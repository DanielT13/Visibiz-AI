/**
 * Scheduled Messages Queue Service
 *
 * Handles:
 * - enqueue/update of scheduled campaign dispatches
 * - queue cancellation when campaign is sent manually
 * - cron worker processing with retry/backoff
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js'
import { startBulkSendJob } from '@/lib/bulk-sending'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

export type ScheduledMessageQueueStatus =
    | 'pending'
    | 'processing'
    | 'retrying'
    | 'sent'
    | 'failed'
    | 'cancelled'

interface ScheduledMessageRow {
    id: string
    campaign_id: string
    business_id: string
    status: ScheduledMessageQueueStatus
    scheduled_for: string
    next_retry_at: string | null
    attempts: number
    max_attempts: number
    last_error: string | null
    last_error_code: string | null
    dispatched_job_id: string | null
}

interface QueueDispatchResult {
    queueId: string
    campaignId: string
    status: ScheduledMessageQueueStatus
    success: boolean
    jobId?: string
    error?: string
    attempts: number
    maxAttempts: number
    nextRetryAt?: string | null
}

interface ProcessQueueResult {
    success: boolean
    processed: number
    dispatched: number
    retried: number
    failed: number
    cancelled: number
    missingSchema?: boolean
    results: QueueDispatchResult[]
    error?: string
}

function getSupabaseAdmin() {
    return createClient(supabaseUrl, supabaseServiceKey, {
        auth: {
            autoRefreshToken: false,
            persistSession: false,
        },
    })
}

function isMissingTableOrFunctionError(error: unknown, token?: string): boolean {
    if (!error || typeof error !== 'object') return false

    const dbError = error as { code?: string; message?: string | null }
    const message = (dbError.message || '').toLowerCase()

    if (dbError.code === 'PGRST205' || dbError.code === '42P01' || dbError.code === '42883') {
        if (!token) return true
        return message.includes(token.toLowerCase())
    }

    return false
}

function computeRetryDelaySeconds(attempts: number): number {
    const base = 30
    const exponential = Math.pow(2, Math.max(attempts - 1, 0)) * base
    return Math.min(exponential, 30 * 60)
}

async function updateQueueRow(
    supabase: SupabaseClient,
    rowId: string,
    update: Record<string, unknown>
) {
    const { error } = await supabase
        .from('scheduled_messages')
        .update({
            ...update,
            updated_at: new Date().toISOString(),
        })
        .eq('id', rowId)

    if (error) {
        console.error('[ScheduledQueue] Failed to update queue row:', error)
    }
}

export async function queueCampaignForScheduledDispatch(args: {
    campaignId: string
    businessId: string
    scheduledFor: string
    maxAttempts?: number
    metadata?: Record<string, unknown>
}): Promise<{ success: boolean; missingSchema?: boolean; error?: string }> {
    const supabase = getSupabaseAdmin()
    const maxAttempts = args.maxAttempts && args.maxAttempts > 0 ? args.maxAttempts : 5

    const { error } = await supabase
        .from('scheduled_messages')
        .upsert(
            {
                campaign_id: args.campaignId,
                business_id: args.businessId,
                status: 'pending',
                scheduled_for: args.scheduledFor,
                next_retry_at: null,
                attempts: 0,
                max_attempts: maxAttempts,
                last_error: null,
                last_error_code: null,
                processed_at: null,
                processing_started_at: null,
                dispatched_job_id: null,
                metadata: args.metadata || {},
            },
            { onConflict: 'campaign_id' }
        )

    if (error) {
        if (isMissingTableOrFunctionError(error, 'scheduled_messages')) {
            return {
                success: false,
                missingSchema: true,
                error: 'Table scheduled_messages manquante (migration 007).',
            }
        }

        console.error('[ScheduledQueue] Failed to upsert scheduled queue row:', error)
        return { success: false, error: error.message || 'Queue upsert failed' }
    }

    return { success: true }
}

export async function cancelScheduledCampaignMessage(
    campaignId: string,
    reason = 'Cancelled before dispatch'
): Promise<{ success: boolean; missingSchema?: boolean; error?: string }> {
    const supabase = getSupabaseAdmin()
    const now = new Date().toISOString()

    const { error } = await supabase
        .from('scheduled_messages')
        .update({
            status: 'cancelled',
            processed_at: now,
            next_retry_at: null,
            last_error: reason,
            updated_at: now,
        })
        .eq('campaign_id', campaignId)
        .in('status', ['pending', 'retrying', 'processing'])

    if (error) {
        if (isMissingTableOrFunctionError(error, 'scheduled_messages')) {
            return {
                success: false,
                missingSchema: true,
                error: 'Table scheduled_messages manquante (migration 007).',
            }
        }

        console.error('[ScheduledQueue] Failed to cancel scheduled queue row:', error)
        return { success: false, error: error.message || 'Queue cancellation failed' }
    }

    return { success: true }
}

export async function processScheduledMessageQueue(limit = 20): Promise<ProcessQueueResult> {
    const supabase = getSupabaseAdmin()

    const { data: claimedRows, error: claimError } = await supabase.rpc('claim_due_scheduled_messages', {
        p_limit: limit,
    })

    if (claimError) {
        if (
            isMissingTableOrFunctionError(claimError, 'scheduled_messages') ||
            isMissingTableOrFunctionError(claimError, 'claim_due_scheduled_messages')
        ) {
            return {
                success: false,
                missingSchema: true,
                processed: 0,
                dispatched: 0,
                retried: 0,
                failed: 0,
                cancelled: 0,
                results: [],
                error: 'Scheduled queue schema missing',
            }
        }

        console.error('[ScheduledQueue] Failed to claim due rows:', claimError)
        return {
            success: false,
            processed: 0,
            dispatched: 0,
            retried: 0,
            failed: 0,
            cancelled: 0,
            results: [],
            error: claimError.message || 'Queue claim failed',
        }
    }

    const queueRows = ((claimedRows || []) as ScheduledMessageRow[])
    if (queueRows.length === 0) {
        return {
            success: true,
            processed: 0,
            dispatched: 0,
            retried: 0,
            failed: 0,
            cancelled: 0,
            results: [],
        }
    }

    const results: QueueDispatchResult[] = []
    let dispatched = 0
    let retried = 0
    let failed = 0
    let cancelled = 0

    for (const row of queueRows) {
        const baseResult: QueueDispatchResult = {
            queueId: row.id,
            campaignId: row.campaign_id,
            status: row.status,
            success: false,
            attempts: row.attempts,
            maxAttempts: row.max_attempts,
        }

        try {
            const { data: campaign, error: campaignError } = await supabase
                .from('campaigns')
                .select('id, status')
                .eq('id', row.campaign_id)
                .single()

            if (campaignError || !campaign) {
                const message = 'Campaign not found'
                await updateQueueRow(supabase, row.id, {
                    status: 'failed',
                    processed_at: new Date().toISOString(),
                    last_error: message,
                    last_error_code: campaignError?.code || 'CAMPAIGN_NOT_FOUND',
                })
                failed++
                results.push({
                    ...baseResult,
                    status: 'failed',
                    error: message,
                })
                continue
            }

            if (campaign.status === 'sent' || campaign.status === 'failed') {
                const message = `Campaign already finalized (${campaign.status})`
                await updateQueueRow(supabase, row.id, {
                    status: 'cancelled',
                    processed_at: new Date().toISOString(),
                    last_error: message,
                    last_error_code: 'CAMPAIGN_FINALIZED',
                })
                cancelled++
                results.push({
                    ...baseResult,
                    status: 'cancelled',
                    error: message,
                })
                continue
            }

            const sendResult = await startBulkSendJob(row.campaign_id)

            if (sendResult.success) {
                await updateQueueRow(supabase, row.id, {
                    status: 'sent',
                    processed_at: new Date().toISOString(),
                    last_error: null,
                    last_error_code: null,
                    dispatched_job_id: sendResult.jobId || null,
                })
                dispatched++
                results.push({
                    ...baseResult,
                    status: 'sent',
                    success: true,
                    jobId: sendResult.jobId,
                })
                continue
            }

            // If a job already exists, treat queue item as dispatched.
            if (sendResult.jobId) {
                await updateQueueRow(supabase, row.id, {
                    status: 'sent',
                    processed_at: new Date().toISOString(),
                    last_error: sendResult.error || 'Existing job already in progress',
                    last_error_code: 'JOB_ALREADY_RUNNING',
                    dispatched_job_id: sendResult.jobId,
                })
                dispatched++
                results.push({
                    ...baseResult,
                    status: 'sent',
                    success: true,
                    jobId: sendResult.jobId,
                    error: sendResult.error,
                })
                continue
            }

            const hasRetryLeft = row.attempts < row.max_attempts
            if (hasRetryLeft) {
                const retryDelaySeconds = computeRetryDelaySeconds(row.attempts)
                const nextRetryAt = new Date(Date.now() + retryDelaySeconds * 1000).toISOString()

                await updateQueueRow(supabase, row.id, {
                    status: 'retrying',
                    next_retry_at: nextRetryAt,
                    last_error: sendResult.error || 'Dispatch failed',
                    last_error_code: 'DISPATCH_FAILED_RETRY',
                })
                retried++
                results.push({
                    ...baseResult,
                    status: 'retrying',
                    error: sendResult.error || 'Dispatch failed',
                    nextRetryAt,
                })
            } else {
                await updateQueueRow(supabase, row.id, {
                    status: 'failed',
                    processed_at: new Date().toISOString(),
                    last_error: sendResult.error || 'Dispatch failed',
                    last_error_code: 'DISPATCH_FAILED_FINAL',
                })
                failed++
                results.push({
                    ...baseResult,
                    status: 'failed',
                    error: sendResult.error || 'Dispatch failed',
                })
            }
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Unknown queue processing error'
            const hasRetryLeft = row.attempts < row.max_attempts

            if (hasRetryLeft) {
                const retryDelaySeconds = computeRetryDelaySeconds(row.attempts)
                const nextRetryAt = new Date(Date.now() + retryDelaySeconds * 1000).toISOString()
                await updateQueueRow(supabase, row.id, {
                    status: 'retrying',
                    next_retry_at: nextRetryAt,
                    last_error: message,
                    last_error_code: 'QUEUE_EXCEPTION_RETRY',
                })
                retried++
                results.push({
                    ...baseResult,
                    status: 'retrying',
                    error: message,
                    nextRetryAt,
                })
            } else {
                await updateQueueRow(supabase, row.id, {
                    status: 'failed',
                    processed_at: new Date().toISOString(),
                    last_error: message,
                    last_error_code: 'QUEUE_EXCEPTION_FINAL',
                })
                failed++
                results.push({
                    ...baseResult,
                    status: 'failed',
                    error: message,
                })
            }
        }
    }

    return {
        success: true,
        processed: queueRows.length,
        dispatched,
        retried,
        failed,
        cancelled,
        results,
    }
}

