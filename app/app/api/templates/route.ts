/**
 * Templates API
 *
 * GET  /api/templates?businessId=...&language=fr
 * POST /api/templates
 */

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { z } from 'zod'

const categoryEnum = z.enum(['MARKETING', 'UTILITY', 'AUTHENTICATION'])
const metaStatusEnum = z.enum(['pending', 'approved', 'rejected', 'pending_deletion'])
const headerTypeEnum = z.enum(['TEXT', 'IMAGE', 'VIDEO', 'DOCUMENT', 'NONE'])

const templateVariableSchema = z.object({
    position: z.number().int().min(1).max(20),
    name: z.string().trim().min(1).max(60),
    example: z.string().trim().max(200).optional(),
})

const templateButtonSchema = z.object({
    type: z.enum(['QUICK_REPLY', 'URL', 'CALL']),
    text: z.string().trim().min(1).max(25),
    url: z.string().url().optional(),
    phoneNumber: z.string().trim().min(8).max(30).optional(),
    phone_number: z.string().trim().min(8).max(30).optional(),
}).superRefine((value, ctx) => {
    if (value.type === 'URL' && !value.url) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['url'],
            message: 'url est requis pour un bouton URL',
        })
    }

    if (value.type === 'CALL' && !value.phoneNumber && !value.phone_number) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['phoneNumber'],
            message: 'phoneNumber est requis pour un bouton CALL',
        })
    }
})

const templatesQuerySchema = z.object({
    businessId: z.string().uuid(),
    language: z.string().trim().min(2).max(10).optional(),
    category: categoryEnum.optional(),
    metaStatus: metaStatusEnum.optional(),
    search: z.string().trim().min(1).max(120).optional(),
    includeInactive: z.boolean().optional(),
})

const createTemplateSchema = z.object({
    businessId: z.string().uuid(),
    templateName: z.string().trim().min(2).max(100),
    category: categoryEnum.default('MARKETING'),
    language: z.string().trim().min(2).max(10).default('fr'),
    headerType: headerTypeEnum.optional(),
    headerText: z.string().trim().max(200).optional(),
    body: z.string().trim().min(1).max(1024),
    footer: z.string().trim().max(60).optional(),
    variables: z.array(templateVariableSchema).max(20).default([]),
    buttons: z.array(templateButtonSchema).max(10).default([]),
    metaStatus: metaStatusEnum.default('pending'),
    isActive: z.boolean().default(true),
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

function normalizeTemplateName(input: string): string {
    return input
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '_')
        .replace(/[^a-z0-9_]/g, '')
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

async function requireBusinessOwnership(
    supabase: Awaited<ReturnType<typeof getAuthenticatedSupabase>>,
    userId: string,
    businessId: string
) {
    const { data: business, error } = await supabase
        .from('businesses')
        .select('id')
        .eq('id', businessId)
        .eq('owner_id', userId)
        .single()

    if (error || !business) {
        return NextResponse.json({ error: 'Business not found' }, { status: 404 })
    }

    return null
}

export async function GET(request: NextRequest) {
    try {
        const supabase = await getAuthenticatedSupabase()
        const { data: { user }, error: authError } = await supabase.auth.getUser()

        if (authError || !user) {
            return NextResponse.json({ error: 'Non autorise' }, { status: 401 })
        }

        const parsed = templatesQuerySchema.safeParse({
            businessId: request.nextUrl.searchParams.get('businessId') ?? undefined,
            language: request.nextUrl.searchParams.get('language') ?? undefined,
            category: request.nextUrl.searchParams.get('category') ?? undefined,
            metaStatus: request.nextUrl.searchParams.get('metaStatus') ?? undefined,
            search: request.nextUrl.searchParams.get('search') ?? undefined,
            includeInactive: request.nextUrl.searchParams.get('includeInactive') === 'true',
        })

        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.errors[0].message },
                { status: 400 }
            )
        }

        const { businessId, language, category, metaStatus, search, includeInactive } = parsed.data

        const accessError = await requireBusinessOwnership(supabase, user.id, businessId)
        if (accessError) return accessError

        let query = supabase
            .from('whatsapp_templates')
            .select('*')
            .eq('business_id', businessId)
            .order('updated_at', { ascending: false })

        if (!includeInactive) {
            query = query.eq('is_active', true)
        }

        if (language) {
            query = query.eq('language', language)
        }

        if (category) {
            query = query.eq('category', category)
        }

        if (metaStatus) {
            query = query.eq('meta_status', metaStatus)
        }

        if (search) {
            const searchValue = search.replace(/[%]/g, '')
            query = query.or(`template_name.ilike.%${searchValue}%,body.ilike.%${searchValue}%`)
        }

        const { data: templates, error } = await query

        if (error) {
            if (isMissingTableError(error, 'whatsapp_templates')) {
                return missingTableResponse('whatsapp_templates')
            }
            console.error('[Templates API] Error fetching templates:', error)
            return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
        }

        return NextResponse.json({ templates: templates || [] })
    } catch (error) {
        console.error('[Templates API] GET error:', error)
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
    }
}

export async function POST(request: NextRequest) {
    try {
        const supabase = await getAuthenticatedSupabase()
        const { data: { user }, error: authError } = await supabase.auth.getUser()

        if (authError || !user) {
            return NextResponse.json({ error: 'Non autorise' }, { status: 401 })
        }

        const body = await request.json()
        const parsed = createTemplateSchema.safeParse(body)

        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.errors[0].message },
                { status: 400 }
            )
        }

        const data = parsed.data
        const normalizedTemplateName = normalizeTemplateName(data.templateName)

        if (!normalizedTemplateName) {
            return NextResponse.json(
                { error: 'templateName invalide' },
                { status: 400 }
            )
        }

        const accessError = await requireBusinessOwnership(supabase, user.id, data.businessId)
        if (accessError) return accessError

        const sanitizedButtons = data.buttons.map(button => ({
            type: button.type,
            text: button.text,
            url: button.url,
            phone_number: button.phoneNumber ?? button.phone_number,
        }))

        const { data: template, error } = await supabase
            .from('whatsapp_templates')
            .insert({
                business_id: data.businessId,
                template_name: normalizedTemplateName,
                category: data.category,
                language: data.language,
                header_type: data.headerType === 'NONE' ? null : (data.headerType ?? null),
                header_text: data.headerText ?? null,
                body: data.body,
                footer: data.footer ?? null,
                variables: data.variables,
                buttons: sanitizedButtons,
                meta_status: data.metaStatus,
                is_active: data.isActive,
                is_default: false,
            })
            .select('*')
            .single()

        if (error) {
            if (error.code === '23505') {
                return NextResponse.json(
                    { error: 'Un template avec ce nom existe deja pour cette langue' },
                    { status: 409 }
                )
            }
            if (isMissingTableError(error, 'whatsapp_templates')) {
                return missingTableResponse('whatsapp_templates')
            }

            console.error('[Templates API] Error creating template:', error)
            return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
        }

        return NextResponse.json({ template }, { status: 201 })
    } catch (error) {
        console.error('[Templates API] POST error:', error)
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
    }
}
