/**
 * Bulk Sending Service
 * 
 * Handles sending campaigns to large contact lists with:
 * - Rate limiting (WhatsApp API limits)
 * - Progress tracking
 * - Error handling and retry logic
 * - Real-time status updates
 */

import { createClient } from '@supabase/supabase-js'
import { sendTextMessage, sendTemplateMessage } from '@/lib/whatsapp'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

// WhatsApp API rate limits (messages per second)
const RATE_LIMITS = {
    tier1: { messagesPerSecond: 80, delayMs: 12.5 },
    tier2: { messagesPerSecond: 400, delayMs: 2.5 },
    tier3: { messagesPerSecond: 2000, delayMs: 0.5 },
}

// Default to tier1 (conservative for new businesses)
const DEFAULT_TIER = 'tier1' as const

function getSupabaseAdmin() {
    return createClient(supabaseUrl, supabaseServiceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
    })
}

/**
 * Sleep utility for rate limiting
 */
function sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
}

/**
 * Start a bulk send job for a campaign
 */
export async function startBulkSendJob(campaignId: string): Promise<{
    success: boolean
    jobId?: string
    totalRecipients?: number
    error?: string
}> {
    const supabase = getSupabaseAdmin()

    // 1. Get campaign details
    const { data: campaign, error: campaignError } = await supabase
        .from('campaigns')
        .select('*')
        .eq('id', campaignId)
        .single()

    if (campaignError || !campaign) {
        return { success: false, error: 'Campaign not found' }
    }

    // 2. Check if job already exists
    const { data: existingJob } = await supabase
        .from('campaign_send_jobs')
        .select('*')
        .eq('campaign_id', campaignId)
        .in('status', ['pending', 'processing'])
        .single()

    if (existingJob) {
        return { 
            success: false, 
            error: 'A send job is already in progress for this campaign',
            jobId: existingJob.id,
        }
    }

    // 3. Get target contacts
    const { data: contacts, error: contactsError } = await supabase
        .from('contacts')
        .select('id, phone, name, segment, tags')
        .eq('business_id', campaign.business_id)
        .not('phone', 'is', null)

    if (contactsError) {
        return { success: false, error: 'Failed to fetch contacts' }
    }

    // Filter by segment if specified
    let targetContacts = contacts || []
    if (campaign.target_segment && campaign.target_segment !== 'all') {
        targetContacts = targetContacts.filter(c => c.segment === campaign.target_segment)
    }

    // Filter by tags if specified
    if (campaign.target_tags && campaign.target_tags.length > 0) {
        targetContacts = targetContacts.filter(c => 
            campaign.target_tags.some((tag: string) => c.tags?.includes(tag))
        )
    }

    // Filter out contacts without valid phone numbers
    targetContacts = targetContacts.filter(c => c.phone && c.phone.length >= 8)

    if (targetContacts.length === 0) {
        return { success: false, error: 'No valid contacts to send to' }
    }

    // 4. Create send job
    const { data: job, error: jobError } = await supabase
        .from('campaign_send_jobs')
        .insert({
            campaign_id: campaignId,
            business_id: campaign.business_id,
            status: 'pending',
            total_recipients: targetContacts.length,
            messages_per_second: RATE_LIMITS[DEFAULT_TIER].messagesPerSecond,
        })
        .select()
        .single()

    if (jobError || !job) {
        console.error('[BulkSend] Error creating job:', jobError)
        return { success: false, error: 'Failed to create send job' }
    }

    // 4b. Mark campaign as sending so UI and analytics stay consistent
    const { error: campaignStatusError } = await supabase
        .from('campaigns')
        .update({
            status: 'sending',
            sent_at: new Date().toISOString(),
            completed_at: null,
            total_recipients: targetContacts.length,
            sent_count: 0,
            delivered_count: 0,
            read_count: 0,
            failed_count: 0,
        })
        .eq('id', campaignId)

    if (campaignStatusError) {
        console.error('[BulkSend] Error updating campaign status to sending:', campaignStatusError)
    }

    // 5. Create individual message records
    const messageRecords = targetContacts.map(contact => ({
        job_id: job.id,
        contact_id: contact.id,
        campaign_id: campaignId,
        status: 'pending',
        message_content: campaign.message_content,
    }))

    const { error: messagesError } = await supabase
        .from('campaign_messages')
        .insert(messageRecords)

    if (messagesError) {
        console.error('[BulkSend] Error creating message records:', messagesError)
        // Continue anyway, we can still send
    }

    // 6. Start the sending process (async, don't wait)
    processBulkSendJob(job.id).catch(error => {
        console.error('[BulkSend] Error in async processing:', error)
    })

    return {
        success: true,
        jobId: job.id,
        totalRecipients: targetContacts.length,
    }
}

/**
 * Process a bulk send job
 * This is the main sending loop
 */
export async function processBulkSendJob(jobId: string): Promise<{
    success: boolean
    sent: number
    failed: number
    error?: string
}> {
    const supabase = getSupabaseAdmin()
    let wasCancelled = false

    // 1. Get job details
    const { data: job, error: jobError } = await supabase
        .from('campaign_send_jobs')
        .select(`
            *,
            campaigns (*)
        `)
        .eq('id', jobId)
        .single()

    if (jobError || !job) {
        return { success: false, sent: 0, failed: 0, error: 'Job not found' }
    }

    // 2. Update job status to processing
    await supabase
        .from('campaign_send_jobs')
        .update({
            status: 'processing',
            started_at: new Date().toISOString(),
        })
        .eq('id', jobId)

    // 3. Get pending messages
    const { data: messages, error: messagesError } = await supabase
        .from('campaign_messages')
        .select(`
            *,
            contacts (phone, name)
        `)
        .eq('job_id', jobId)
        .eq('status', 'pending')

    if (messagesError) {
        console.error('[BulkSend] Error fetching messages:', messagesError)
        return { success: false, sent: 0, failed: 0, error: 'Failed to fetch messages' }
    }

    const campaign = job.campaigns
    const rateLimit = RATE_LIMITS[DEFAULT_TIER]
    let sentCount = job.sent_count || 0
    let failedCount = job.failed_count || 0
    const errors: Array<{ contact_id: string; error: string; timestamp: string }> =
        Array.isArray(job.errors) ? job.errors.slice(-100) : []

    // 4. Send each message with rate limiting
    for (const message of messages || []) {
        try {
            // Allow user cancellation to stop processing quickly
            const { data: latestJob } = await supabase
                .from('campaign_send_jobs')
                .select('status')
                .eq('id', jobId)
                .single()

            if (latestJob?.status === 'cancelled') {
                wasCancelled = true
                break
            }

            const phone = message.contacts?.phone
            if (!phone) {
                // Mark as failed - no phone
                await supabase
                    .from('campaign_messages')
                    .update({
                        status: 'failed',
                        error_message: 'No phone number',
                        failed_at: new Date().toISOString(),
                    })
                    .eq('id', message.id)
                
                failedCount++
                continue
            }

            // Send the message
            let result
            if (campaign.template_name) {
                // Send template message
                result = await sendTemplateMessage(
                    phone,
                    campaign.template_name,
                    campaign.template_language || 'fr',
                    campaign.template_variables || []
                )
            } else {
                // Send text message
                result = await sendTextMessage(phone, campaign.message_content)
            }

            if (result.success) {
                // Update message status
                await supabase
                    .from('campaign_messages')
                    .update({
                        status: 'sent',
                        external_message_id: result.messageId,
                        sent_at: new Date().toISOString(),
                    })
                    .eq('id', message.id)

                sentCount++
            } else {
                // Handle failure
                await supabase
                    .from('campaign_messages')
                    .update({
                        status: 'failed',
                        error_message: result.error || 'Unknown error',
                        failed_at: new Date().toISOString(),
                    })
                    .eq('id', message.id)

                errors.push({
                    contact_id: message.contact_id,
                    error: result.error || 'Unknown error',
                    timestamp: new Date().toISOString(),
                })
                failedCount++
            }

            // Update job progress
            await supabase
                .from('campaign_send_jobs')
                .update({
                    sent_count: sentCount,
                    failed_count: failedCount,
                    errors: errors.slice(-100), // Keep last 100 errors
                    updated_at: new Date().toISOString(),
                })
                .eq('id', jobId)

            // Rate limiting delay
            await sleep(rateLimit.delayMs)

        } catch (error) {
            console.error('[BulkSend] Error sending message:', error)
            
            // Mark as failed
            await supabase
                .from('campaign_messages')
                .update({
                    status: 'failed',
                    error_message: error instanceof Error ? error.message : 'Unknown error',
                    failed_at: new Date().toISOString(),
                })
                .eq('id', message.id)

            failedCount++
        }
    }

    if (wasCancelled) {
        return {
            success: false,
            sent: sentCount,
            failed: failedCount,
            error: 'Job cancelled',
        }
    }

    // 5. Mark job as completed
    await supabase
        .from('campaign_send_jobs')
        .update({
            status: 'completed',
            completed_at: new Date().toISOString(),
            sent_count: sentCount,
            failed_count: failedCount,
        })
        .eq('id', jobId)

    // 6. Update campaign status
    const finalCampaignStatus = sentCount === 0 ? 'failed' : 'sent'
    await supabase
        .from('campaigns')
        .update({
            status: finalCampaignStatus,
            sent_count: sentCount,
            failed_count: failedCount,
            completed_at: new Date().toISOString(),
        })
        .eq('id', campaign.id)

    return {
        success: true,
        sent: sentCount,
        failed: failedCount,
    }
}

/**
 * Get job progress for real-time updates
 */
export async function getJobProgress(jobId: string): Promise<{
    success: boolean
    progress?: {
        status: string
        total: number
        sent: number
        delivered: number
        failed: number
        startedAt?: string
        completedAt?: string
        errors: Array<{ contact_id: string; error: string }>
    }
    error?: string
}> {
    const supabase = getSupabaseAdmin()

    const { data: job, error } = await supabase
        .from('campaign_send_jobs')
        .select('*')
        .eq('id', jobId)
        .single()

    if (error || !job) {
        return { success: false, error: 'Job not found' }
    }

    return {
        success: true,
        progress: {
            status: job.status,
            total: job.total_recipients,
            sent: job.sent_count,
            delivered: job.delivered_count,
            failed: job.failed_count,
            startedAt: job.started_at,
            completedAt: job.completed_at,
            errors: job.errors || [],
        },
    }
}

/**
 * Cancel a running job
 */
export async function cancelJob(jobId: string): Promise<{
    success: boolean
    error?: string
}> {
    const supabase = getSupabaseAdmin()

    const { data: job } = await supabase
        .from('campaign_send_jobs')
        .select('status, campaign_id')
        .eq('id', jobId)
        .single()

    if (!job) {
        return { success: false, error: 'Job not found' }
    }

    if (job.status === 'completed') {
        return { success: false, error: 'Job already completed' }
    }

    // Update job status
    const { error } = await supabase
        .from('campaign_send_jobs')
        .update({
            status: 'cancelled',
            completed_at: new Date().toISOString(),
        })
        .eq('id', jobId)

    if (error) {
        return { success: false, error: 'Failed to cancel job' }
    }

    // Mark pending messages as cancelled
    await supabase
        .from('campaign_messages')
        .update({ status: 'failed', error_message: 'Job cancelled' })
        .eq('job_id', jobId)
        .eq('status', 'pending')

    // Keep campaign state aligned after cancellation
    await supabase
        .from('campaigns')
        .update({
            status: 'failed',
            completed_at: new Date().toISOString(),
        })
        .eq('id', job.campaign_id)

    return { success: true }
}

/**
 * Retry failed messages
 */
export async function retryFailedMessages(jobId: string): Promise<{
    success: boolean
    retryCount?: number
    error?: string
}> {
    const supabase = getSupabaseAdmin()

    // Load job and ensure it can be retried.
    const { data: job } = await supabase
        .from('campaign_send_jobs')
        .select('id, status, campaign_id')
        .eq('id', jobId)
        .single()

    if (!job) {
        return { success: false, error: 'Job not found' }
    }

    if (job.status === 'processing' || job.status === 'pending') {
        return { success: false, error: 'Job is already running' }
    }

    // Get failed messages for this job.
    const { data: failedMessages, error } = await supabase
        .from('campaign_messages')
        .select('*')
        .eq('job_id', jobId)
        .eq('status', 'failed')

    if (error || !failedMessages?.length) {
        return { success: false, error: 'No failed messages to retry' }
    }

    // Reset failed messages to pending for another attempt.
    const { error: updateError } = await supabase
        .from('campaign_messages')
        .update({
            status: 'pending',
            external_message_id: null,
            error_message: null,
            error_code: null,
            sent_at: null,
            delivered_at: null,
            read_at: null,
            failed_at: null,
        })
        .eq('job_id', jobId)
        .eq('status', 'failed')

    if (updateError) {
        return { success: false, error: 'Failed to reset messages' }
    }

    // Re-open current job and clear failed counters; the processor will continue from pending rows.
    const { error: jobUpdateError } = await supabase
        .from('campaign_send_jobs')
        .update({
            status: 'pending',
            failed_count: 0,
            completed_at: null,
            updated_at: new Date().toISOString(),
        })
        .eq('id', jobId)

    if (jobUpdateError) {
        return { success: false, error: 'Failed to prepare retry job' }
    }

    // Keep campaign state aligned while retrying.
    await supabase
        .from('campaigns')
        .update({
            status: 'sending',
            completed_at: null,
        })
        .eq('id', job.campaign_id)

    // Restart processing asynchronously.
    processBulkSendJob(jobId).catch(retryError => {
        console.error('[BulkSend] Error while retrying failed messages:', retryError)
    })

    return { success: true, retryCount: failedMessages.length }
}
