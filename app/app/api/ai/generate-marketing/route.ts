/**
 * AI Generate Marketing Message API
 * 
 * POST /api/ai/generate-marketing
 * 
 * Generate a WhatsApp marketing message for a product/service.
 */

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { generateMarketingMessage, isAIConfigured } from '@/lib/ai'
import { z } from 'zod'

const generateMarketingSchema = z.object({
    productDescription: z.string().min(5).max(500),
    tone: z.enum(['casual', 'professional', 'urgent']).default('casual'),
    targetAudience: z.string().max(200).optional(),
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
        const result = generateMarketingSchema.safeParse(body)

        if (!result.success) {
            return NextResponse.json(
                { error: result.error.errors[0].message },
                { status: 400 }
            )
        }

        const { productDescription, tone, targetAudience } = result.data

        const aiResult = await generateMarketingMessage(
            productDescription,
            tone,
            targetAudience
        )

        if (!aiResult.success) {
            if (aiResult.statusCode === 429) {
                return NextResponse.json(
                    {
                        error: 'Quota IA atteint. Réessayez dans quelques instants.',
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
        console.error('[AI Generate Marketing] Error:', error)
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
    }
}
