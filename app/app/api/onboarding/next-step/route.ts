/**
 * Onboarding Next Step API
 *
 * GET /api/onboarding/next-step
 *
 * Returns the next blocking action after login to guide users through:
 * 1) business creation
 * 2) WhatsApp connection
 * 3) contacts import
 * 4) template setup
 */

import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

type NextAction =
    | 'create_business'
    | 'connect_whatsapp'
    | 'add_contacts'
    | 'create_template'
    | 'ready'

function collectErrorSignals(error: unknown): string {
    const signals: string[] = []
    const seen = new Set<unknown>()
    const queue: unknown[] = [error]

    while (queue.length > 0 && signals.length < 20) {
        const current = queue.shift()
        if (!current || seen.has(current)) continue
        seen.add(current)

        if (typeof current === 'string') {
            signals.push(current)
            continue
        }

        if (typeof current !== 'object') continue

        const candidate = current as {
            message?: unknown
            code?: unknown
            status?: unknown
            name?: unknown
            cause?: unknown
            error?: unknown
            details?: unknown
        }

        if (typeof candidate.message === 'string') signals.push(candidate.message)
        if (typeof candidate.code === 'string') signals.push(candidate.code)
        if (typeof candidate.status === 'string') signals.push(candidate.status)
        if (typeof candidate.name === 'string') signals.push(candidate.name)

        if (candidate.cause) queue.push(candidate.cause)
        if (candidate.error) queue.push(candidate.error)
        if (Array.isArray(candidate.details)) {
            candidate.details.forEach((detail) => queue.push(detail))
        }
    }

    return signals.join(' | ').toLowerCase()
}

function isSupabaseNetworkError(error: unknown): boolean {
    const signalText = collectErrorSignals(error)
    return (
        signalText.includes('fetch failed') ||
        signalText.includes('enotfound') ||
        signalText.includes('getaddrinfo') ||
        signalText.includes('connect timeout') ||
        signalText.includes('und_err_connect_timeout') ||
        signalText.includes('socket hang up')
    )
}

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

function buildChecklist(
    hasBusiness: boolean,
    hasWhatsApp: boolean,
    hasContacts: boolean,
    hasTemplates: boolean,
    businessId?: string
) {
    return [
        {
            key: 'business',
            label: 'Creer une entreprise',
            completed: hasBusiness,
            route: '/dashboard',
        },
        {
            key: 'whatsapp',
            label: 'Connecter WhatsApp',
            completed: hasWhatsApp,
            route: businessId ? `/dashboard/business/${businessId}` : '/dashboard',
        },
        {
            key: 'contacts',
            label: 'Ajouter des contacts',
            completed: hasContacts,
            route: businessId ? `/dashboard/contacts?business=${businessId}` : '/dashboard/contacts',
        },
        {
            key: 'templates',
            label: 'Configurer un template',
            completed: hasTemplates,
            route: '/dashboard/templates',
        },
    ]
}

function buildResponse(payload: {
    action: NextAction
    route: string
    message: string
    businessId?: string
    hasBusiness: boolean
    hasWhatsApp: boolean
    hasContacts: boolean
    hasTemplates: boolean
}) {
    return {
        success: true,
        action: payload.action,
        route: payload.route,
        message: payload.message,
        businessId: payload.businessId,
        checklist: buildChecklist(
            payload.hasBusiness,
            payload.hasWhatsApp,
            payload.hasContacts,
            payload.hasTemplates,
            payload.businessId
        ),
    }
}

export async function GET() {
    try {
        const supabase = await getAuthenticatedSupabase()
        const { data: { user }, error: authError } = await supabase.auth.getUser()

        if (authError) {
            if (isSupabaseNetworkError(authError)) {
                console.error('[Onboarding API] Supabase network error during auth:', authError)
                return NextResponse.json(
                    {
                        error: 'Connexion a Supabase indisponible.',
                        code: 'supabase_unreachable',
                    },
                    { status: 503 }
                )
            }
            return NextResponse.json({ error: 'Non autorise' }, { status: 401 })
        }

        if (!user) {
            return NextResponse.json({ error: 'Non autorise' }, { status: 401 })
        }

        const { data: businesses, error: businessesError } = await supabase
            .from('businesses')
            .select('id, status')
            .eq('owner_id', user.id)
            .order('created_at', { ascending: true })

        if (businessesError) {
            console.error('[Onboarding API] Error fetching businesses:', businessesError)
            return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
        }

        const businessRows = businesses || []

        if (businessRows.length === 0) {
            return NextResponse.json(
                buildResponse({
                    action: 'create_business',
                    route: '/dashboard',
                    message: 'Creez votre premiere entreprise pour commencer.',
                    hasBusiness: false,
                    hasWhatsApp: false,
                    hasContacts: false,
                    hasTemplates: false,
                })
            )
        }

        const primaryBusiness = businessRows.find((business) => business.status === 'active') || businessRows[0]
        const businessId = primaryBusiness.id

        const { data: whatsappAccount, error: whatsappError } = await supabase
            .from('social_accounts')
            .select('id')
            .eq('business_id', businessId)
            .eq('platform', 'whatsapp')
            .eq('is_active', true)
            .limit(1)
            .maybeSingle()

        if (whatsappError && !isMissingTableError(whatsappError, 'social_accounts')) {
            console.error('[Onboarding API] Error fetching social accounts:', whatsappError)
            return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
        }

        const hasWhatsApp = !!whatsappAccount

        const { count: contactsCount, error: contactsError } = await supabase
            .from('contacts')
            .select('id', { count: 'exact', head: true })
            .eq('business_id', businessId)

        if (contactsError) {
            console.error('[Onboarding API] Error counting contacts:', contactsError)
            return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
        }

        const hasContacts = (contactsCount || 0) > 0

        const { count: templatesCount, error: templatesError } = await supabase
            .from('whatsapp_templates')
            .select('id', { count: 'exact', head: true })
            .eq('business_id', businessId)
            .eq('is_active', true)

        if (templatesError) {
            if (isMissingTableError(templatesError, 'whatsapp_templates')) {
                return NextResponse.json(
                    {
                        error: 'Table whatsapp_templates manquante. Appliquez la migration 006_templates_bootstrap.sql.',
                        code: 'templates_schema_missing',
                    },
                    { status: 503 }
                )
            }

            console.error('[Onboarding API] Error counting templates:', templatesError)
            return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
        }

        const hasTemplates = (templatesCount || 0) > 0

        if (!hasWhatsApp) {
            return NextResponse.json(
                buildResponse({
                    action: 'connect_whatsapp',
                    route: `/dashboard/business/${businessId}`,
                    message: 'Connectez votre compte WhatsApp Business pour envoyer des messages.',
                    businessId,
                    hasBusiness: true,
                    hasWhatsApp: false,
                    hasContacts,
                    hasTemplates,
                })
            )
        }

        if (!hasContacts) {
            return NextResponse.json(
                buildResponse({
                    action: 'add_contacts',
                    route: `/dashboard/contacts?business=${businessId}`,
                    message: 'Ajoutez vos premiers contacts pour lancer vos campagnes.',
                    businessId,
                    hasBusiness: true,
                    hasWhatsApp: true,
                    hasContacts: false,
                    hasTemplates,
                })
            )
        }

        if (!hasTemplates) {
            return NextResponse.json(
                buildResponse({
                    action: 'create_template',
                    route: '/dashboard/templates',
                    message: 'Creez un template WhatsApp avant votre premiere campagne.',
                    businessId,
                    hasBusiness: true,
                    hasWhatsApp: true,
                    hasContacts: true,
                    hasTemplates: false,
                })
            )
        }

        return NextResponse.json(
            buildResponse({
                action: 'ready',
                route: '/dashboard/campaigns',
                message: 'Votre espace est pret. Vous pouvez lancer une campagne.',
                businessId,
                hasBusiness: true,
                hasWhatsApp: true,
                hasContacts: true,
                hasTemplates: true,
            })
        )
    } catch (error) {
        if (isSupabaseNetworkError(error)) {
            console.error('[Onboarding API] GET network error:', error)
            return NextResponse.json(
                {
                    error: 'Connexion a Supabase indisponible.',
                    code: 'supabase_unreachable',
                },
                { status: 503 }
            )
        }

        console.error('[Onboarding API] GET error:', error)
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
    }
}
