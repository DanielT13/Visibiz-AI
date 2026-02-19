/**
 * Cron Route: Process Scheduled Campaigns
 *
 * GET /api/cron/scheduled-campaigns
 *
 * Called by Vercel Cron Jobs every 5 minutes.
 * Protected by CRON_SECRET to prevent unauthorized access.
 */

import { NextRequest, NextResponse } from 'next/server'
import { processScheduledCampaigns } from '@/lib/campaigns'
import { processScheduledMessageQueue } from '@/lib/scheduled-messages'

export async function GET(request: NextRequest) {
    try {
        // Verify cron secret (Vercel sends this header)
        const authHeader = request.headers.get('authorization')
        const cronSecret = process.env.CRON_SECRET

        if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        console.log('[Cron] Processing scheduled queue...')

        const queueResult = await processScheduledMessageQueue(30)

        // Backward-compatible fallback if migration 007 is not applied yet.
        if (queueResult.missingSchema) {
            console.warn('[Cron] scheduled_messages schema missing, falling back to legacy scheduled campaigns processor')
            const legacyResult = await processScheduledCampaigns()

            return NextResponse.json({
                success: true,
                mode: 'legacy_fallback',
                processed: legacyResult.processed,
                results: legacyResult.results,
                warning: queueResult.error,
            })
        }

        console.log(
            `[Cron] Queue processed=${queueResult.processed}, dispatched=${queueResult.dispatched}, retried=${queueResult.retried}, failed=${queueResult.failed}, cancelled=${queueResult.cancelled}`
        )

        return NextResponse.json({
            success: queueResult.success,
            mode: 'scheduled_queue',
            processed: queueResult.processed,
            dispatched: queueResult.dispatched,
            retried: queueResult.retried,
            failed: queueResult.failed,
            cancelled: queueResult.cancelled,
            results: queueResult.results,
            error: queueResult.error,
        })
    } catch (error) {
        console.error('[Cron] Error processing scheduled campaigns:', error)
        return NextResponse.json({ error: 'Internal error' }, { status: 500 })
    }
}
