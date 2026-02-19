/**
 * Scheduling API - Best Times Endpoint
 * 
 * GET /api/scheduling/best-times
 * Returns AI-recommended best times to send messages
 * 
 * Query params:
 * - businessId: UUID of the business
 */

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { calculateBestSendTime } from '@/lib/ai'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

function getSupabaseAdmin() {
    return createClient(supabaseUrl, supabaseServiceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
    })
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
                    } catch {
                        // Cookie already set
                    }
                },
            },
        }
    )
}

async function requireBusinessAccess(businessId: string) {
    const supabase = await getAuthenticatedSupabase()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
        return { ok: false as const, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
    }

    const { data: business, error: businessError } = await supabase
        .from('businesses')
        .select('id')
        .eq('id', businessId)
        .eq('owner_id', user.id)
        .single()

    if (businessError || !business) {
        return { ok: false as const, response: NextResponse.json({ error: 'Business not found' }, { status: 404 }) }
    }

    return { ok: true as const, response: null }
}

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const businessId = searchParams.get('businessId')

        if (!businessId) {
            return NextResponse.json(
                { error: 'businessId is required' },
                { status: 400 }
            )
        }

        const access = await requireBusinessAccess(businessId)
        if (!access.ok) return access.response

        const supabase = getSupabaseAdmin()

        // Calculate or retrieve best send time
        const result = await calculateBestSendTime(businessId, supabase)

        if (!result.success) {
            return NextResponse.json(
                { error: result.error || 'Failed to calculate best times' },
                { status: 500 }
            )
        }

        return NextResponse.json({
            success: true,
            recommendation: result.recommendation,
        })
    } catch (error) {
        console.error('[API] Error in best-times endpoint:', error)
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        )
    }
}

/**
 * POST /api/scheduling/best-times
 * Refresh the scheduling insights for a business
 */
export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const { businessId } = body

        if (!businessId) {
            return NextResponse.json(
                { error: 'businessId is required' },
                { status: 400 }
            )
        }

        const access = await requireBusinessAccess(businessId)
        if (!access.ok) return access.response

        const supabase = getSupabaseAdmin()

        // Force recalculation
        const result = await calculateBestSendTime(businessId, supabase)

        if (!result.success) {
            return NextResponse.json(
                { error: result.error || 'Failed to refresh best times' },
                { status: 500 }
            )
        }

        return NextResponse.json({
            success: true,
            message: 'Scheduling insights refreshed',
            recommendation: result.recommendation,
        })
    } catch (error) {
        console.error('[API] Error refreshing best times:', error)
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        )
    }
}
