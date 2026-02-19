/**
 * Smart Schedule API
 * 
 * POST /api/scheduling/smart-schedule
 * Schedule a campaign using AI-recommended best time
 * 
 * Body:
 * - campaignId: UUID of the campaign to schedule
 * - useAI: boolean (default: true) - whether to use AI recommendation
 * - overrideTime: optional ISO date string to override AI recommendation
 */

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { calculateBestSendTime, SchedulingRecommendation } from '@/lib/ai'
import { queueCampaignForScheduledDispatch } from '@/lib/scheduled-messages'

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

export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const { campaignId, useAI = true, overrideTime } = body

        if (!campaignId) {
            return NextResponse.json(
                { error: 'campaignId is required' },
                { status: 400 }
            )
        }

        const authenticatedSupabase = await getAuthenticatedSupabase()
        const { data: { user }, error: authError } = await authenticatedSupabase.auth.getUser()
        if (authError || !user) {
            return NextResponse.json(
                { error: 'Unauthorized' },
                { status: 401 }
            )
        }

        const supabase = getSupabaseAdmin()

        // 1. Get the campaign
        const { data: campaign, error: campaignError } = await authenticatedSupabase
            .from('campaigns')
            .select('*')
            .eq('id', campaignId)
            .single()

        if (campaignError || !campaign) {
            return NextResponse.json(
                { error: 'Campaign not found' },
                { status: 404 }
            )
        }

        // 2. Check campaign status
        if (campaign.status !== 'draft') {
            return NextResponse.json(
                { error: `Campaign status is '${campaign.status}', must be 'draft' to schedule` },
                { status: 400 }
            )
        }

        let scheduledAt: Date
        let recommendation: SchedulingRecommendation | undefined

        // 3. Determine scheduled time
        if (overrideTime) {
            // Use provided override time
            scheduledAt = new Date(overrideTime)
        } else if (useAI) {
            // Get AI recommendation
            const result = await calculateBestSendTime(campaign.business_id, supabase)

            if (!result.success || !result.recommendation) {
                return NextResponse.json(
                    { error: result.error || 'Failed to get AI recommendation' },
                    { status: 500 }
                )
            }

            recommendation = result.recommendation

            // Calculate the next occurrence of the recommended time
            scheduledAt = getNextOccurrence(
                recommendation.bestHour,
                recommendation.bestDay
            )
        } else {
            return NextResponse.json(
                { error: 'Either useAI must be true or overrideTime must be provided' },
                { status: 400 }
            )
        }

        // 4. Validate scheduled time is in the future
        if (scheduledAt <= new Date()) {
            // If the recommended time is today but already passed, schedule for tomorrow
            scheduledAt.setDate(scheduledAt.getDate() + 1)
        }

        // 5. Update campaign with scheduled time
        const { error: updateError } = await supabase
            .from('campaigns')
            .update({
                status: 'scheduled',
                scheduled_at: scheduledAt.toISOString(),
                updated_at: new Date().toISOString(),
            })
            .eq('id', campaignId)

        if (updateError) {
            console.error('[API] Error updating campaign:', updateError)
            return NextResponse.json(
                { error: 'Failed to schedule campaign' },
                { status: 500 }
            )
        }

        const queueResult = await queueCampaignForScheduledDispatch({
            campaignId,
            businessId: campaign.business_id,
            scheduledFor: scheduledAt.toISOString(),
            metadata: { source: 'api_smart_schedule' },
        })

        if (!queueResult.success) {
            console.error('[API] Error queueing scheduled campaign:', queueResult.error)
        }

        // 6. Return success with details
        return NextResponse.json({
            success: true,
            campaignId,
            scheduledAt: scheduledAt.toISOString(),
            formattedTime: formatDateTime(scheduledAt),
            queueWarning: queueResult.success ? null : queueResult.error,
            recommendation: recommendation ? {
                bestHour: recommendation.bestHour,
                bestDay: recommendation.bestDay,
                confidence: recommendation.confidence,
                reason: recommendation.reason,
                dataMaturity: recommendation.dataMaturity,
            } : null,
        })
    } catch (error) {
        console.error('[API] Error in smart-schedule:', error)
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        )
    }
}

/**
 * Get the next occurrence of a specific hour and day of week
 * 
 * @param hour - Hour of day (0-23)
 * @param dayOfWeek - Day of week (0=Sunday, 1=Monday, ..., 6=Saturday)
 * @returns Date object of next occurrence
 */
function getNextOccurrence(hour: number, dayOfWeek: number): Date {
    const now = new Date()
    const result = new Date()
    
    // Set the hour
    result.setHours(hour, 0, 0, 0)
    
    // Calculate days to add to reach the target day of week
    const currentDay = now.getDay()
    let daysToAdd = dayOfWeek - currentDay
    
    // If the day has already passed this week, go to next week
    if (daysToAdd < 0 || (daysToAdd === 0 && result <= now)) {
        daysToAdd += 7
    }
    
    // If same day but time has passed, go to next week
    if (daysToAdd === 0 && result <= now) {
        daysToAdd = 7
    }
    
    result.setDate(result.getDate() + daysToAdd)
    
    return result
}

/**
 * Format date for display
 */
function formatDateTime(date: Date): string {
    const days = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']
    const day = days[date.getDay()]
    const hours = date.getHours().toString().padStart(2, '0')
    const minutes = date.getMinutes().toString().padStart(2, '0')
    const dateStr = date.toLocaleDateString('fr-FR', { 
        day: 'numeric', 
        month: 'long',
        year: 'numeric'
    })
    
    return `${day} ${dateStr} à ${hours}h${minutes}`
}
