/**
 * AI Suggest Reply API
 * 
 * POST /api/ai/suggest-reply
 * 
 * Generate smart reply suggestions for a WhatsApp conversation.
 */

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { suggestReplies, isAIConfigured } from '@/lib/ai'
import { z } from 'zod'

const suggestReplySchema = z.object({
    messages: z.array(z.object({
        role: z.enum(['client', 'business']),
        content: z.string(),
    })).min(1).max(20),
    businessName: z.string().optional(),
    businessType: z.string().optional(),
})

export async function POST(request: NextRequest) {
    try {
        if (!isAIConfigured()) {
            return NextResponse.json(
                { error: 'Service IA non configuré. Ajoutez GEMINI_API_KEY.' },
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
            return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
        }

        const body = await request.json()
        const result = suggestReplySchema.safeParse(body)

        if (!result.success) {
            return NextResponse.json(
                { error: result.error.errors[0].message },
                { status: 400 }
            )
        }

        const { messages, businessName, businessType } = result.data

        const aiResult = await suggestReplies(messages, {
            name: businessName,
            type: businessType,
        })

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
            suggestions: aiResult.suggestions,
            fallbackUsed: !!aiResult.fallbackUsed,
            retryAfterSeconds: aiResult.retryAfterSeconds,
            warning: aiResult.fallbackUsed ? 'ai_quota_exceeded' : undefined,
        })
    } catch (error) {
        console.error('[AI Suggest Reply] Error:', error)
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
    }
}
