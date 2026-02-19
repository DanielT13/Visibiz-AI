/**
 * Campaign Detail API
 * 
 * GET    /api/campaigns/[id] — Campaign details + recipients
 * PATCH  /api/campaigns/[id] — Update draft campaign
 * DELETE /api/campaigns/[id] — Delete draft campaign
 */

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import {
    cancelScheduledCampaignMessage,
    queueCampaignForScheduledDispatch,
} from '@/lib/scheduled-messages'

function normalizeScheduleDateInput(value: unknown): string | null {
    if (typeof value !== 'string') return null

    const raw = value.trim()
    if (!raw) return null

    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) {
        const parsedLocal = new Date(`${raw}:00`)
        if (Number.isNaN(parsedLocal.getTime())) return null
        return parsedLocal.toISOString()
    }

    const parsed = new Date(raw)
    if (Number.isNaN(parsed.getTime())) return null
    return parsed.toISOString()
}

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
                    } catch { /* Cookie already set */ }
                },
            },
        }
    )
}

export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params
        const supabase = await getAuthenticatedSupabase()
        const { data: { user }, error: authError } = await supabase.auth.getUser()

        if (authError || !user) {
            return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
        }

        // Get campaign
        const { data: campaign, error } = await supabase
            .from('campaigns')
            .select('*')
            .eq('id', id)
            .single()

        if (error || !campaign) {
            return NextResponse.json({ error: 'Campagne non trouvée' }, { status: 404 })
        }

        // Get recipients with contact names
        const { data: recipients } = await supabase
            .from('campaign_recipients')
            .select('*, contacts(name, phone)')
            .eq('campaign_id', id)
            .order('sent_at', { ascending: false })

        return NextResponse.json({ campaign, recipients: recipients || [] })
    } catch (error) {
        console.error('[Campaigns API] GET detail error:', error)
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
    }
}

export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params
        const supabase = await getAuthenticatedSupabase()
        const { data: { user }, error: authError } = await supabase.auth.getUser()

        if (authError || !user) {
            return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
        }

        // Verify campaign exists and is a draft
        const { data: existing } = await supabase
            .from('campaigns')
            .select('status')
            .eq('id', id)
            .single()

        if (!existing) {
            return NextResponse.json({ error: 'Campagne non trouvée' }, { status: 404 })
        }

        if (existing.status !== 'draft' && existing.status !== 'scheduled') {
            return NextResponse.json(
                { error: 'Seules les campagnes brouillon ou programmées peuvent être modifiées' },
                { status: 400 }
            )
        }

        const body = await request.json()

        // Only allow updating safe fields
        const allowedFields = ['name', 'message_content', 'message_type', 'template_name',
            'media_url', 'target_segment', 'target_tags', 'scheduled_at']

        const updateData: Record<string, unknown> = {}
        for (const field of allowedFields) {
            // Map camelCase to snake_case
            const camelField = field.replace(/_([a-z])/g, (_, l) => l.toUpperCase())
            if (body[camelField] !== undefined) {
                updateData[field] = body[camelField]
            }
            if (body[field] !== undefined) {
                updateData[field] = body[field]
            }
        }

        // Update status if scheduledAt is set/unset
        if ('scheduled_at' in updateData) {
            const scheduledAtRaw = updateData.scheduled_at
            const normalizedScheduledAt = normalizeScheduleDateInput(scheduledAtRaw)

            if (scheduledAtRaw !== null && scheduledAtRaw !== undefined && !normalizedScheduledAt) {
                return NextResponse.json(
                    { error: 'Format scheduled_at invalide' },
                    { status: 400 }
                )
            }

            updateData.scheduled_at = normalizedScheduledAt
            updateData.status = normalizedScheduledAt ? 'scheduled' : 'draft'
        }

        const { data: campaign, error } = await supabase
            .from('campaigns')
            .update(updateData)
            .eq('id', id)
            .select()
            .single()

        if (error) {
            console.error('[Campaigns API] Error updating campaign:', error)
            return NextResponse.json({ error: 'Erreur lors de la mise à jour' }, { status: 500 })
        }

        let queueWarning: string | null = null

        if ('scheduled_at' in updateData) {
            if (campaign.scheduled_at) {
                const queueResult = await queueCampaignForScheduledDispatch({
                    campaignId: campaign.id,
                    businessId: campaign.business_id,
                    scheduledFor: campaign.scheduled_at,
                    metadata: { source: 'api_campaigns_patch' },
                })

                if (!queueResult.success) {
                    queueWarning = queueResult.error || 'Impossible de mettre la campagne en file de planification.'
                    console.error('[Campaigns API] Queue scheduling warning:', queueWarning)
                }
            } else {
                const cancelResult = await cancelScheduledCampaignMessage(
                    campaign.id,
                    'Campaign unscheduled from API patch'
                )

                if (!cancelResult.success) {
                    queueWarning = cancelResult.error || 'Impossible de retirer la campagne de la file planifiee.'
                    console.error('[Campaigns API] Queue cancellation warning:', queueWarning)
                }
            }
        }

        return NextResponse.json({ campaign, queueWarning })
    } catch (error) {
        console.error('[Campaigns API] PATCH error:', error)
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
    }
}

export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params
        const supabase = await getAuthenticatedSupabase()
        const { data: { user }, error: authError } = await supabase.auth.getUser()

        if (authError || !user) {
            return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
        }

        // Verify campaign is deletable
        const { data: existing } = await supabase
            .from('campaigns')
            .select('status')
            .eq('id', id)
            .single()

        if (!existing) {
            return NextResponse.json({ error: 'Campagne non trouvée' }, { status: 404 })
        }

        if (existing.status === 'sending') {
            return NextResponse.json(
                { error: 'Impossible de supprimer une campagne en cours d\'envoi' },
                { status: 400 }
            )
        }

        const { error } = await supabase
            .from('campaigns')
            .delete()
            .eq('id', id)

        if (error) {
            console.error('[Campaigns API] Error deleting campaign:', error)
            return NextResponse.json({ error: 'Erreur lors de la suppression' }, { status: 500 })
        }

        return NextResponse.json({ success: true })
    } catch (error) {
        console.error('[Campaigns API] DELETE error:', error)
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
    }
}
