/**
 * Default Templates API
 *
 * GET /api/templates/default?language=fr&category=MARKETING
 */

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { z } from 'zod'

const categoryEnum = z.enum(['MARKETING', 'UTILITY', 'AUTHENTICATION'])

const defaultTemplatesQuerySchema = z.object({
    language: z.string().trim().min(2).max(10).optional(),
    category: categoryEnum.optional(),
})

function isMissingTableError(error: unknown, tableName: string): boolean {
    if (!error || typeof error !== 'object') return false

    const err = error as { code?: string; message?: string | null }
    const message = typeof err.message === 'string' ? err.message : ''
    const normalizedMessage = message.toLowerCase()

    return (
        (err.code === 'PGRST205' && message.includes(`'public.${tableName}'`)) ||
        (err.code === '42P01' && normalizedMessage.includes(tableName.toLowerCase()))
    )
}

function missingTableResponse(tableName: string) {
    return NextResponse.json(
        {
            error: `Table ${tableName} manquante. Appliquez la migration 006_templates_bootstrap.sql puis reessayez.`,
            code: 'templates_schema_missing',
        },
        { status: 503 }
    )
}

async function getAuthenticatedSupabase() {
    const cookieStore = await cookies()
    return createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() {
                    return cookieStore.getAll()
                },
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

export async function GET(request: NextRequest) {
    try {
        const supabase = await getAuthenticatedSupabase()
        const { data: { user }, error: authError } = await supabase.auth.getUser()

        if (authError || !user) {
            return NextResponse.json({ error: 'Non autorise' }, { status: 401 })
        }

        const parsed = defaultTemplatesQuerySchema.safeParse({
            language: request.nextUrl.searchParams.get('language') ?? undefined,
            category: request.nextUrl.searchParams.get('category') ?? undefined,
        })

        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.errors[0].message },
                { status: 400 }
            )
        }

        const { language, category } = parsed.data

        let query = supabase
            .from('default_templates')
            .select('*')
            .order('is_togo_optimized', { ascending: false })
            .order('template_name', { ascending: true })

        if (language) {
            query = query.eq('language', language)
        }

        if (category) {
            query = query.eq('category', category)
        }

        const { data: templates, error } = await query

        if (error) {
            if (isMissingTableError(error, 'default_templates')) {
                return missingTableResponse('default_templates')
            }
            console.error('[Templates Default API] Error fetching default templates:', error)
            return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
        }

        if ((templates?.length ?? 0) > 0 || !language || language === 'fr') {
            return NextResponse.json({ templates: templates || [] })
        }

        // Fallback to French defaults when requested language has no seed templates yet.
        let fallbackQuery = supabase
            .from('default_templates')
            .select('*')
            .eq('language', 'fr')
            .order('is_togo_optimized', { ascending: false })
            .order('template_name', { ascending: true })

        if (category) {
            fallbackQuery = fallbackQuery.eq('category', category)
        }

        const { data: fallbackTemplates, error: fallbackError } = await fallbackQuery

        if (fallbackError) {
            if (isMissingTableError(fallbackError, 'default_templates')) {
                return missingTableResponse('default_templates')
            }
            console.error('[Templates Default API] Error fetching fallback templates:', fallbackError)
            return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
        }

        return NextResponse.json({
            templates: fallbackTemplates || [],
            fallbackLanguage: 'fr',
        })
    } catch (error) {
        console.error('[Templates Default API] GET error:', error)
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
    }
}
