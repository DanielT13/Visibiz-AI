/**
 * Campaigns API — CRUD operations
 * 
 * GET  /api/campaigns?businessId=xxx — List campaigns
 * POST /api/campaigns — Create a new campaign
 */

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { z } from 'zod'
import { queueCampaignForScheduledDispatch } from '@/lib/scheduled-messages'

const createCampaignSchema = z.object({
    businessId: z.string().uuid(),
    name: z.string().min(2).max(100),
    messageContent: z.string().min(1).max(4096),
    messageType: z.enum(['text', 'template', 'image']).default('text'),
    templateName: z.string().optional(),
    mediaUrl: z.string().url().optional(),
    targetSegment: z.enum(['all', 'new', 'warm', 'hot', 'inactive']).default('all'),
    targetTags: z.array(z.string()).default([]),
    scheduledAt: z.string().trim().min(1).optional(),
}).superRefine((value, ctx) => {
    if (value.messageType === 'template' && !value.templateName) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['templateName'],
            message: 'templateName est requis pour un message template',
        })
    }
})

function normalizeScheduleDateInput(value?: string): string | null {
    if (!value) return null

    const raw = value.trim()
    if (!raw) return null

    // HTML datetime-local format: YYYY-MM-DDTHH:mm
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

export async function GET(request: NextRequest) {
    try {
        const supabase = await getAuthenticatedSupabase()
        const { data: { user }, error: authError } = await supabase.auth.getUser()

        if (authError || !user) {
            return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
        }

        const businessId = request.nextUrl.searchParams.get('businessId')
        if (!businessId) {
            return NextResponse.json({ error: 'businessId requis' }, { status: 400 })
        }

        const { data: campaigns, error } = await supabase
            .from('campaigns')
            .select('*')
            .eq('business_id', businessId)
            .order('created_at', { ascending: false })

        if (error) {
            console.error('[Campaigns API] Error fetching campaigns:', error)
            return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
        }

        return NextResponse.json({ campaigns: campaigns || [] })
    } catch (error) {
        console.error('[Campaigns API] GET error:', error)
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
    }
}

export async function POST(request: NextRequest) {
    try {
        const supabase = await getAuthenticatedSupabase()
        const { data: { user }, error: authError } = await supabase.auth.getUser()

        if (authError || !user) {
            return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
        }

        const body = await request.json()
        const result = createCampaignSchema.safeParse(body)

        if (!result.success) {
            return NextResponse.json(
                { error: result.error.errors[0].message },
                { status: 400 }
            )
        }

        const data = result.data
        const normalizedScheduledAt = normalizeScheduleDateInput(data.scheduledAt)

        if (data.scheduledAt && !normalizedScheduledAt) {
            return NextResponse.json(
                { error: 'Format scheduledAt invalide' },
                { status: 400 }
            )
        }

        // Determine initial status
        const status = normalizedScheduledAt ? 'scheduled' : 'draft'

        const { data: campaign, error } = await supabase
            .from('campaigns')
            .insert({
                business_id: data.businessId,
                name: data.name,
                message_content: data.messageContent,
                message_type: data.messageType,
                template_name: data.messageType === 'template' ? data.templateName : null,
                media_url: data.mediaUrl,
                target_segment: data.targetSegment,
                target_tags: data.targetTags,
                status,
                scheduled_at: normalizedScheduledAt,
            })
            .select()
            .single()

        if (error) {
            console.error('[Campaigns API] Error creating campaign:', error)
            return NextResponse.json({ error: 'Erreur lors de la création' }, { status: 500 })
        }

        let queueWarning: string | null = null

        if (campaign.status === 'scheduled' && campaign.scheduled_at) {
            const queueResult = await queueCampaignForScheduledDispatch({
                campaignId: campaign.id,
                businessId: campaign.business_id,
                scheduledFor: campaign.scheduled_at,
                metadata: { source: 'api_campaigns_post' },
            })

            if (!queueResult.success) {
                queueWarning = queueResult.error || 'Impossible de mettre la campagne en file de planification.'
                console.error('[Campaigns API] Scheduled queue warning:', queueWarning)
            }
        }

        return NextResponse.json({ campaign, queueWarning }, { status: 201 })
    } catch (error) {
        console.error('[Campaigns API] POST error:', error)
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
    }
}
