/**
 * Bulk Send API Endpoint
 * 
 * POST /api/campaigns/[id]/bulk-send
 * Start a bulk send job for a campaign
 * 
 * GET /api/campaigns/[id]/bulk-send
 * Get progress of current/last send job
 * 
 * PATCH /api/campaigns/[id]/bulk-send?jobId=...
 * Retry failed messages for a completed/failed job
 */

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { 
    startBulkSendJob, 
    getJobProgress, 
    cancelJob,
    retryFailedMessages,
} from '@/lib/bulk-sending'
import { cancelScheduledCampaignMessage } from '@/lib/scheduled-messages'

async function getAuthenticatedSupabase() {
    const cookieStore = await cookies()
    return createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() { return cookieStore.getAll() },
                setAll(cookiesToSet) {
                    try {
                        cookiesToSet.forEach(({ name, value, options }) =>
                            cookieStore.set(name, value, options)
                        )
                    } catch {
                        // Cookie already set
                    }
                },
            },
        }
    )
}

async function requireCampaignAccess(campaignId: string) {
    const supabase = await getAuthenticatedSupabase()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
        return { supabase, ok: false as const, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
    }

    const { data: campaign, error: campaignError } = await supabase
        .from('campaigns')
        .select('id')
        .eq('id', campaignId)
        .single()

    if (campaignError || !campaign) {
        return { supabase, ok: false as const, response: NextResponse.json({ error: 'Campaign not found' }, { status: 404 }) }
    }

    return { supabase, ok: true as const, response: null }
}

async function requireJobAccess(
    supabase: Awaited<ReturnType<typeof getAuthenticatedSupabase>>,
    campaignId: string,
    jobId: string
) {
    const { data: job, error } = await supabase
        .from('campaign_send_jobs')
        .select('id')
        .eq('id', jobId)
        .eq('campaign_id', campaignId)
        .single()

    if (error || !job) {
        return { ok: false as const, response: NextResponse.json({ error: 'Job not found' }, { status: 404 }) }
    }

    return { ok: true as const, response: null }
}

export async function POST(
    _request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const campaignId = params.id
        const access = await requireCampaignAccess(campaignId)
        if (!access.ok) return access.response

        const queueCancelResult = await cancelScheduledCampaignMessage(
            campaignId,
            'Campaign sent manually via bulk-send endpoint'
        )
        if (!queueCancelResult.success && !queueCancelResult.missingSchema) {
            console.error('[API] Failed to cancel scheduled queue row:', queueCancelResult.error)
        }

        const result = await startBulkSendJob(campaignId)

        if (!result.success) {
            const statusCode = result.jobId ? 409 : 400
            return NextResponse.json(
                {
                    error: result.error,
                    jobId: result.jobId,
                },
                { status: statusCode }
            )
        }

        return NextResponse.json({
            success: true,
            jobId: result.jobId,
            totalRecipients: result.totalRecipients,
            message: `Envoi démarré pour ${result.totalRecipients} contacts`,
        })
    } catch (error) {
        console.error('[API] Error in bulk-send:', error)
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        )
    }
}

export async function GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const campaignId = params.id
        const access = await requireCampaignAccess(campaignId)
        if (!access.ok) return access.response

        const supabase = access.supabase
        const { searchParams } = new URL(request.url)
        const jobId = searchParams.get('jobId')

        if (jobId) {
            const jobAccess = await requireJobAccess(supabase, campaignId, jobId)
            if (!jobAccess.ok) return jobAccess.response

            // Get specific job progress
            const result = await getJobProgress(jobId)

            if (!result.success) {
                return NextResponse.json(
                    { error: result.error },
                    { status: 404 }
                )
            }

            return NextResponse.json({
                success: true,
                progress: result.progress,
            })
        }

        // Get latest job for campaign
        const { data: job } = await supabase
            .from('campaign_send_jobs')
            .select('id')
            .eq('campaign_id', campaignId)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle()

        if (!job) {
            return NextResponse.json({
                success: true,
                progress: null,
                message: 'No send jobs found for this campaign',
            })
        }

        const result = await getJobProgress(job.id)

        return NextResponse.json({
            success: true,
            jobId: job.id,
            progress: result.progress,
        })
    } catch (error) {
        console.error('[API] Error getting job progress:', error)
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        )
    }
}

export async function DELETE(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const campaignId = params.id
        const access = await requireCampaignAccess(campaignId)
        if (!access.ok) return access.response

        const supabase = access.supabase
        const { searchParams } = new URL(request.url)
        const jobId = searchParams.get('jobId')

        if (!jobId) {
            return NextResponse.json(
                { error: 'jobId is required' },
                { status: 400 }
            )
        }

        const jobAccess = await requireJobAccess(supabase, campaignId, jobId)
        if (!jobAccess.ok) return jobAccess.response

        const result = await cancelJob(jobId)

        if (!result.success) {
            return NextResponse.json(
                { error: result.error },
                { status: 400 }
            )
        }

        return NextResponse.json({
            success: true,
            message: 'Job cancelled',
        })
    } catch (error) {
        console.error('[API] Error cancelling job:', error)
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        )
    }
}

export async function PATCH(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const campaignId = params.id
        const access = await requireCampaignAccess(campaignId)
        if (!access.ok) return access.response

        const supabase = access.supabase
        const { searchParams } = new URL(request.url)
        const jobId = searchParams.get('jobId')

        if (!jobId) {
            return NextResponse.json(
                { error: 'jobId is required' },
                { status: 400 }
            )
        }

        const jobAccess = await requireJobAccess(supabase, campaignId, jobId)
        if (!jobAccess.ok) return jobAccess.response

        const result = await retryFailedMessages(jobId)

        if (!result.success) {
            return NextResponse.json(
                { error: result.error },
                { status: 400 }
            )
        }

        return NextResponse.json({
            success: true,
            retryCount: result.retryCount,
            message: `Retry started for ${result.retryCount} failed message(s)`,
        })
    } catch (error) {
        console.error('[API] Error retrying failed messages:', error)
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        )
    }
}
