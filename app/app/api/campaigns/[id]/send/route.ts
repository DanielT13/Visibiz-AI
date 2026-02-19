/**
 * Campaign Send API
 *
 * POST /api/campaigns/[id]/send — legacy endpoint that now starts bulk send jobs.
 */

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { startBulkSendJob } from '@/lib/bulk-sending'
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

export async function POST(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params
        const supabase = await getAuthenticatedSupabase()
        const { data: { user }, error: authError } = await supabase.auth.getUser()

        if (authError || !user) {
            return NextResponse.json({ error: 'Non autorise' }, { status: 401 })
        }

        // Verify campaign exists and belongs to user (via RLS)
        const { data: campaign, error } = await supabase
            .from('campaigns')
            .select('id, status, business_id')
            .eq('id', id)
            .single()

        if (error || !campaign) {
            return NextResponse.json({ error: 'Campagne non trouvee' }, { status: 404 })
        }

        if (campaign.status !== 'draft' && campaign.status !== 'scheduled') {
            return NextResponse.json(
                { error: `Cette campagne a deja le statut "${campaign.status}"` },
                { status: 400 }
            )
        }

        const queueCancelResult = await cancelScheduledCampaignMessage(
            id,
            'Campaign sent manually via legacy send endpoint'
        )
        if (!queueCancelResult.success && !queueCancelResult.missingSchema) {
            console.error('[Campaigns Send API] Queue cancellation warning:', queueCancelResult.error)
        }

        // Start bulk send job (async processing + progress tracking)
        const result = await startBulkSendJob(id)

        if (!result.success) {
            const statusCode = result.jobId ? 409 : 500
            return NextResponse.json(
                {
                    error: result.error || 'Echec du demarrage de l envoi',
                    jobId: result.jobId,
                },
                { status: statusCode }
            )
        }

        return NextResponse.json({
            success: true,
            jobId: result.jobId,
            totalRecipients: result.totalRecipients,
            message: `Envoi demarre pour ${result.totalRecipients} contacts`,
        })
    } catch (error) {
        console.error('[Campaigns Send API] Error:', error)
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
    }
}

