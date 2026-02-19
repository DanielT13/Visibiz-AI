/**
 * AI Score Contact API
 *
 * POST /api/ai/score-contact
 *
 * Score a contact (hot/warm/new/inactive) from message history.
 */

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { scoreContact, isAIConfigured } from '@/lib/ai'
import { z } from 'zod'

const scoreContactSchema = z.object({
    messages: z.array(z.object({
        direction: z.string().min(1).max(50),
        content: z.string().min(1).max(2000),
        sent_at: z.string().min(1).max(120),
    })).max(200).default([]),
    contactAge: z.number().int().min(0).max(36500).default(0),
})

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
        const parsed = scoreContactSchema.safeParse(body)

        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.errors[0].message },
                { status: 400 }
            )
        }

        const { messages, contactAge } = parsed.data
        const aiResult = await scoreContact(messages, contactAge)

        if (!aiResult.success) {
            if (aiResult.statusCode === 429) {
                return NextResponse.json(
                    {
                        error: 'Quota IA atteint. Reessayez dans quelques instants.',
                        retryAfterSeconds: aiResult.retryAfterSeconds,
                    },
                    { status: 503 }
                )
            }

            return NextResponse.json(
                { error: aiResult.error || 'Erreur du fournisseur IA' },
                { status: 502 }
            )
        }

        return NextResponse.json({
            result: aiResult.result,
            fallbackUsed: !!aiResult.fallbackUsed,
            retryAfterSeconds: aiResult.retryAfterSeconds,
            warning: aiResult.fallbackUsed ? 'ai_quota_exceeded' : undefined,
        })
    } catch (error) {
        console.error('[AI Score Contact] Error:', error)
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
    }
}
