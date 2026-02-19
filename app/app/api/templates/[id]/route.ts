/**
 * Template Detail API
 *
 * PATCH  /api/templates/[id]
 * DELETE /api/templates/[id]
 */

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { z } from 'zod'

const categoryEnum = z.enum(['MARKETING', 'UTILITY', 'AUTHENTICATION'])
const metaStatusEnum = z.enum(['pending', 'approved', 'rejected', 'pending_deletion'])
const headerTypeEnum = z.enum(['TEXT', 'IMAGE', 'VIDEO', 'DOCUMENT', 'NONE'])
const qualityScoreEnum = z.enum(['UNKNOWN', 'LOW', 'MEDIUM', 'HIGH'])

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

const updateTemplateSchema = z.object({
    templateName: z.string().trim().min(2).max(100).optional(),
    category: categoryEnum.optional(),
    language: z.string().trim().min(2).max(10).optional(),
    headerType: headerTypeEnum.optional(),
    headerText: z.string().trim().max(200).nullable().optional(),
    body: z.string().trim().min(1).max(1024).optional(),
    footer: z.string().trim().max(60).nullable().optional(),
    variables: z.array(templateVariableSchema).max(20).optional(),
    buttons: z.array(templateButtonSchema).max(10).optional(),
    metaStatus: metaStatusEnum.optional(),
    rejectionReason: z.string().trim().max(500).nullable().optional(),
    qualityScore: qualityScoreEnum.nullable().optional(),
    isActive: z.boolean().optional(),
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

async function requireTemplateAccess(
    supabase: Awaited<ReturnType<typeof getAuthenticatedSupabase>>,
    templateId: string
) {
    const { data: template, error } = await supabase
        .from('whatsapp_templates')
        .select('id')
        .eq('id', templateId)
        .single()

    if (error && isMissingTableError(error, 'whatsapp_templates')) {
        return missingTableResponse('whatsapp_templates')
    }

    if (error || !template) {
        return NextResponse.json({ error: 'Template non trouve' }, { status: 404 })
    }

    return null
}

export async function PATCH(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const supabase = await getAuthenticatedSupabase()
        const { data: { user }, error: authError } = await supabase.auth.getUser()

        if (authError || !user) {
            return NextResponse.json({ error: 'Non autorise' }, { status: 401 })
        }

        const templateId = params.id
        const accessError = await requireTemplateAccess(supabase, templateId)
        if (accessError) return accessError

        const body = await request.json()
        const parsed = updateTemplateSchema.safeParse(body)

        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.errors[0].message },
                { status: 400 }
            )
        }

        const data = parsed.data
        const updateData: Record<string, unknown> = {}

        if (data.templateName !== undefined) {
            const normalized = normalizeTemplateName(data.templateName)
            if (!normalized) {
                return NextResponse.json({ error: 'templateName invalide' }, { status: 400 })
            }
            updateData.template_name = normalized
        }

        if (data.category !== undefined) updateData.category = data.category
        if (data.language !== undefined) updateData.language = data.language
        if (data.headerType !== undefined) updateData.header_type = data.headerType === 'NONE' ? null : data.headerType
        if (data.headerText !== undefined) updateData.header_text = data.headerText
        if (data.body !== undefined) updateData.body = data.body
        if (data.footer !== undefined) updateData.footer = data.footer
        if (data.variables !== undefined) updateData.variables = data.variables
        if (data.metaStatus !== undefined) updateData.meta_status = data.metaStatus
        if (data.rejectionReason !== undefined) updateData.rejection_reason = data.rejectionReason
        if (data.qualityScore !== undefined) updateData.quality_score = data.qualityScore
        if (data.isActive !== undefined) updateData.is_active = data.isActive

        if (data.buttons !== undefined) {
            updateData.buttons = data.buttons.map(button => ({
                type: button.type,
                text: button.text,
                url: button.url,
                phone_number: button.phoneNumber ?? button.phone_number,
            }))
        }

        if (Object.keys(updateData).length === 0) {
            return NextResponse.json(
                { error: 'Aucun champ a mettre a jour' },
                { status: 400 }
            )
        }

        const { data: template, error } = await supabase
            .from('whatsapp_templates')
            .update(updateData)
            .eq('id', templateId)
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

            console.error('[Template Detail API] Error updating template:', error)
            return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
        }

        return NextResponse.json({ template })
    } catch (error) {
        console.error('[Template Detail API] PATCH error:', error)
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
    }
}

export async function DELETE(
    _request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const supabase = await getAuthenticatedSupabase()
        const { data: { user }, error: authError } = await supabase.auth.getUser()

        if (authError || !user) {
            return NextResponse.json({ error: 'Non autorise' }, { status: 401 })
        }

        const templateId = params.id
        const accessError = await requireTemplateAccess(supabase, templateId)
        if (accessError) return accessError

        const { error } = await supabase
            .from('whatsapp_templates')
            .update({
                is_active: false,
                meta_status: 'pending_deletion',
            })
            .eq('id', templateId)

        if (error) {
            if (isMissingTableError(error, 'whatsapp_templates')) {
                return missingTableResponse('whatsapp_templates')
            }
            console.error('[Template Detail API] Error deleting template:', error)
            return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
        }

        return NextResponse.json({ success: true })
    } catch (error) {
        console.error('[Template Detail API] DELETE error:', error)
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
    }
}
