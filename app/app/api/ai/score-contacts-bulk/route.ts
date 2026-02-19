/**
 * AI Bulk Contact Scoring API
 *
 * POST /api/ai/score-contacts-bulk
 *
 * Score multiple contacts and optionally apply AI segment updates.
 */

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { scoreContact, isAIConfigured } from '@/lib/ai'
import { z } from 'zod'

const bulkScoreSchema = z.object({
    businessId: z.string().min(1).max(100),
    contactIds: z.array(z.string().min(1).max(100)).min(1).max(50),
    autoApplySegment: z.boolean().default(false),
})

type ContactRow = {
    id: string
    business_id: string
    segment: 'new' | 'warm' | 'hot' | 'inactive'
    first_contact_at: string | null
    created_at: string
}

type MessageRow = {
    direction: string
    content: string | null
    sent_at: string
}

function calculateContactAgeDays(firstContactAt?: string | null, createdAt?: string | null): number {
    const baseDate = firstContactAt || createdAt
    if (!baseDate) return 0

    const parsedDate = new Date(baseDate)
    if (!Number.isFinite(parsedDate.getTime())) return 0

    const diffMs = Date.now() - parsedDate.getTime()
    return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)))
}

export async function POST(request: NextRequest) {
    try {
        if (!isAIConfigured()) {
            return NextResponse.json(
                { error: 'Service IA non configure. Ajoutez GEMINI_API_KEY.' },
                { status: 503 }
            )
        }

        // Auth check
        const cookieStore = await cookies()
        const supabase = createServerClient(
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

        const { data: { user }, error: authError } = await supabase.auth.getUser()
        if (authError || !user) {
            return NextResponse.json({ error: 'Non autorise' }, { status: 401 })
        }

        const body = await request.json()
        const parsed = bulkScoreSchema.safeParse(body)

        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.errors[0].message },
                { status: 400 }
            )
        }

        const { businessId, contactIds, autoApplySegment } = parsed.data

        const uniqueContactIds = [...new Set(contactIds)]
        if (uniqueContactIds.length === 0) {
            return NextResponse.json({ error: 'Aucun contact a analyser.' }, { status: 400 })
        }

        const { data: contactsData, error: contactsError } = await supabase
            .from('contacts')
            .select('id, business_id, segment, first_contact_at, created_at')
            .eq('business_id', businessId)
            .in('id', uniqueContactIds)

        if (contactsError) {
            console.error('[AI Bulk Score] Error fetching contacts:', contactsError)
            return NextResponse.json({ error: 'Impossible de charger les contacts.' }, { status: 500 })
        }

        const contacts = (contactsData || []) as ContactRow[]
        if (contacts.length === 0) {
            return NextResponse.json({ error: 'Aucun contact valide trouve.' }, { status: 404 })
        }

        let successCount = 0
        let failedCount = 0
        let fallbackCount = 0
        let updatedCount = 0

        const items: Array<{
            contactId: string
            success: boolean
            result?: {
                score: 'new' | 'warm' | 'hot' | 'inactive'
                confidence: number
                reason: string
            }
            fallbackUsed?: boolean
            segmentBefore?: 'new' | 'warm' | 'hot' | 'inactive'
            segmentAfter?: 'new' | 'warm' | 'hot' | 'inactive'
            segmentApplied?: boolean
            retryAfterSeconds?: number
            error?: string
        }> = []

        for (const contact of contacts) {
            const { data: messageData, error: messagesError } = await supabase
                .from('messages')
                .select('direction, content, sent_at')
                .eq('business_id', businessId)
                .eq('contact_id', contact.id)
                .order('sent_at', { ascending: false })
                .limit(20)

            if (messagesError) {
                failedCount += 1
                items.push({
                    contactId: contact.id,
                    success: false,
                    error: 'Impossible de charger les messages du contact.',
                })
                continue
            }

            const normalizedMessages = ((messageData || []) as MessageRow[])
                .filter(message => (
                    typeof message.direction === 'string' &&
                    typeof message.content === 'string' &&
                    message.content.trim().length > 0 &&
                    typeof message.sent_at === 'string'
                ))
                .map(message => ({
                    direction: message.direction,
                    content: message.content!.trim(),
                    sent_at: message.sent_at,
                }))

            const contactAge = calculateContactAgeDays(contact.first_contact_at, contact.created_at)
            const aiResult = await scoreContact(normalizedMessages, contactAge)

            if (!aiResult.success || !aiResult.result) {
                failedCount += 1
                items.push({
                    contactId: contact.id,
                    success: false,
                    error: aiResult.error || 'Echec du scoring IA',
                    retryAfterSeconds: aiResult.retryAfterSeconds,
                })
                continue
            }

            successCount += 1
            const fallbackUsed = !!aiResult.fallbackUsed
            if (fallbackUsed) fallbackCount += 1

            let segmentApplied = false
            let segmentAfter = contact.segment
            let applyError: string | undefined

            if (autoApplySegment && !fallbackUsed && aiResult.result.score !== contact.segment) {
                const updatedAt = new Date().toISOString()
                const { error: updateError } = await supabase
                    .from('contacts')
                    .update({
                        segment: aiResult.result.score,
                        updated_at: updatedAt,
                    })
                    .eq('id', contact.id)
                    .eq('business_id', businessId)

                if (updateError) {
                    applyError = 'Score calcule, mais segment non mis a jour.'
                } else {
                    segmentApplied = true
                    segmentAfter = aiResult.result.score
                    updatedCount += 1
                }
            }

            items.push({
                contactId: contact.id,
                success: true,
                result: aiResult.result,
                fallbackUsed,
                retryAfterSeconds: aiResult.retryAfterSeconds,
                segmentBefore: contact.segment,
                segmentAfter,
                segmentApplied,
                error: applyError,
            })
        }

        return NextResponse.json({
            summary: {
                requested: uniqueContactIds.length,
                processed: contacts.length,
                success: successCount,
                failed: failedCount,
                fallback: fallbackCount,
                segmentUpdated: updatedCount,
            },
            items,
        })
    } catch (error) {
        console.error('[AI Bulk Score] Error:', error)
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
    }
}
