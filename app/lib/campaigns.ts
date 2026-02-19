/**
 * Campaign Service
 * 
 * Manages WhatsApp marketing campaigns: creation, sending,
 * recipient targeting, and status tracking.
 */

import { createClient } from '@supabase/supabase-js'
import { sendTextMessage, sendTemplateMessage } from '@/lib/whatsapp'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

function getSupabaseAdmin() {
    return createClient(supabaseUrl, supabaseServiceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
    })
}

type CampaignDeliveryStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'failed'

type LegacyCampaignRecipient = {
    id: string
    campaign_id: string
    status: string
    whatsapp_message_id: string | null
}

const STATUS_RANK: Record<CampaignDeliveryStatus, number> = {
    failed: -1,
    pending: 0,
    sent: 1,
    delivered: 2,
    read: 3,
}

export function normalizeDeliveryStatus(status: string): CampaignDeliveryStatus | null {
    const normalized = status.toLowerCase()
    if (normalized === 'pending' || normalized === 'sent' || normalized === 'delivered' || normalized === 'read' || normalized === 'failed') {
        return normalized
    }
    return null
}

export function shouldApplyStatusTransition(
    current: CampaignDeliveryStatus,
    next: CampaignDeliveryStatus
): boolean {
    if (current === next) return false

    // Do not downgrade from a final "read" state.
    if (current === 'read') return false

    // Allow recovery from failed to later delivery states.
    if (current === 'failed') {
        return next === 'sent' || next === 'delivered' || next === 'read'
    }

    // "failed" can happen before delivery/read.
    if (next === 'failed') return true

    return STATUS_RANK[next] > STATUS_RANK[current]
}

export function buildCampaignMessageStatusUpdate(status: CampaignDeliveryStatus, tsISO: string): Record<string, string> {
    const updateData: Record<string, string> = { status }
    if (status === 'sent') updateData.sent_at = tsISO
    if (status === 'delivered') updateData.delivered_at = tsISO
    if (status === 'read') updateData.read_at = tsISO
    if (status === 'failed') updateData.failed_at = tsISO
    return updateData
}

function buildRecipientStatusUpdate(status: CampaignDeliveryStatus, tsISO: string): Record<string, string> {
    const updateData: Record<string, string> = { status }
    if (status === 'sent') updateData.sent_at = tsISO
    if (status === 'delivered') updateData.delivered_at = tsISO
    if (status === 'read') updateData.read_at = tsISO
    return updateData
}

function isMissingColumnError(error: { message?: string } | null, column: string): boolean {
    if (!error?.message) return false
    return error.message.toLowerCase().includes(column.toLowerCase())
}

async function countCampaignMessagesByStatuses(
    supabase: ReturnType<typeof getSupabaseAdmin>,
    campaignId: string,
    statuses: CampaignDeliveryStatus[],
    jobId?: string | null
): Promise<number> {
    let query = supabase
        .from('campaign_messages')
        .select('id', { count: 'exact', head: true })
        .eq('campaign_id', campaignId)

    if (jobId) {
        query = query.eq('job_id', jobId)
    }

    query = statuses.length === 1
        ? query.eq('status', statuses[0])
        : query.in('status', statuses)

    const { count, error } = await query
    if (error) {
        console.error('[Campaigns] Failed to count campaign_messages:', error)
        return 0
    }
    return count || 0
}

async function countCampaignRecipientsByStatuses(
    supabase: ReturnType<typeof getSupabaseAdmin>,
    campaignId: string,
    statuses: CampaignDeliveryStatus[]
): Promise<number> {
    let query = supabase
        .from('campaign_recipients')
        .select('id', { count: 'exact', head: true })
        .eq('campaign_id', campaignId)

    query = statuses.length === 1
        ? query.eq('status', statuses[0])
        : query.in('status', statuses)

    const { count, error } = await query
    if (error) {
        console.error('[Campaigns] Failed to count campaign_recipients:', error)
        return 0
    }
    return count || 0
}

async function recalculateCountersFromCampaignMessages(
    supabase: ReturnType<typeof getSupabaseAdmin>,
    campaignId: string,
    jobId?: string | null
) {
    const [campaignSent, campaignDelivered, campaignRead, campaignFailed] = await Promise.all([
        countCampaignMessagesByStatuses(supabase, campaignId, ['sent', 'delivered', 'read']),
        countCampaignMessagesByStatuses(supabase, campaignId, ['delivered', 'read']),
        countCampaignMessagesByStatuses(supabase, campaignId, ['read']),
        countCampaignMessagesByStatuses(supabase, campaignId, ['failed']),
    ])

    await supabase
        .from('campaigns')
        .update({
            sent_count: campaignSent,
            delivered_count: campaignDelivered,
            read_count: campaignRead,
            failed_count: campaignFailed,
        })
        .eq('id', campaignId)

    if (jobId) {
        const [jobSent, jobDelivered, jobRead, jobFailed] = await Promise.all([
            countCampaignMessagesByStatuses(supabase, campaignId, ['sent', 'delivered', 'read'], jobId),
            countCampaignMessagesByStatuses(supabase, campaignId, ['delivered', 'read'], jobId),
            countCampaignMessagesByStatuses(supabase, campaignId, ['read'], jobId),
            countCampaignMessagesByStatuses(supabase, campaignId, ['failed'], jobId),
        ])

        await supabase
            .from('campaign_send_jobs')
            .update({
                sent_count: jobSent,
                delivered_count: jobDelivered,
                read_count: jobRead,
                failed_count: jobFailed,
                updated_at: new Date().toISOString(),
            })
            .eq('id', jobId)
    }
}

async function recalculateCountersFromCampaignRecipients(
    supabase: ReturnType<typeof getSupabaseAdmin>,
    campaignId: string
) {
    const [sent, delivered, read, failed] = await Promise.all([
        countCampaignRecipientsByStatuses(supabase, campaignId, ['sent', 'delivered', 'read']),
        countCampaignRecipientsByStatuses(supabase, campaignId, ['delivered', 'read']),
        countCampaignRecipientsByStatuses(supabase, campaignId, ['read']),
        countCampaignRecipientsByStatuses(supabase, campaignId, ['failed']),
    ])

    await supabase
        .from('campaigns')
        .update({
            sent_count: sent,
            delivered_count: delivered,
            read_count: read,
            failed_count: failed,
        })
        .eq('id', campaignId)
}

async function findLegacyCampaignRecipientByMessageId(
    supabase: ReturnType<typeof getSupabaseAdmin>,
    messageId: string
): Promise<LegacyCampaignRecipient | null> {
    const byExternal = await supabase
        .from('campaign_recipients')
        .select('id, campaign_id, status, whatsapp_message_id')
        .eq('external_message_id', messageId)
        .maybeSingle()

    if (!byExternal.error && byExternal.data) {
        return byExternal.data as LegacyCampaignRecipient
    }

    if (byExternal.error && !isMissingColumnError(byExternal.error, 'external_message_id')) {
        console.error('[Campaigns] Error searching campaign recipient by external_message_id:', byExternal.error)
    }

    const byLegacy = await supabase
        .from('campaign_recipients')
        .select('id, campaign_id, status, whatsapp_message_id')
        .eq('whatsapp_message_id', messageId)
        .maybeSingle()

    if (byLegacy.error) {
        console.error('[Campaigns] Error searching campaign recipient by whatsapp_message_id:', byLegacy.error)
        return null
    }

    return (byLegacy.data as LegacyCampaignRecipient | null) || null
}

// ─── Target Contacts ────────────────────────────────────────────

export interface TargetContact {
    id: string
    phone: string
    name?: string
}

/**
 * Get contacts matching a campaign's targeting criteria.
 */
export async function getTargetContacts(
    businessId: string,
    segment: string,
    tags: string[]
): Promise<TargetContact[]> {
    const supabase = getSupabaseAdmin()

    let query = supabase
        .from('contacts')
        .select('id, phone, name')
        .eq('business_id', businessId)
        .not('phone', 'is', null)

    // Filter by segment (unless 'all')
    if (segment && segment !== 'all') {
        query = query.eq('segment', segment)
    }

    // Filter by tags (contacts must have at least one matching tag)
    if (tags && tags.length > 0) {
        query = query.overlaps('tags', tags)
    }

    const { data, error } = await query

    if (error) {
        console.error('[Campaigns] Error fetching target contacts:', error)
        return []
    }

    // Filter out contacts without valid phone numbers
    return (data || []).filter(
        (c) => !!c.phone && c.phone.length >= 8
    ) as TargetContact[]
}

// ─── Send Campaign ──────────────────────────────────────────────

/**
 * Send a campaign to all targeted recipients.
 * This is the main broadcast function.
 * 
 * Rate limiting: WhatsApp allows ~80 messages/second for tier 1.
 * We add a small delay between messages to avoid rate limits.
 */
export async function sendCampaign(campaignId: string): Promise<{
    success: boolean
    sent: number
    failed: number
    error?: string
}> {
    const supabase = getSupabaseAdmin()

    // 1. Get campaign
    const { data: campaign, error: campaignError } = await supabase
        .from('campaigns')
        .select('*')
        .eq('id', campaignId)
        .single()

    if (campaignError || !campaign) {
        return { success: false, sent: 0, failed: 0, error: 'Campaign not found' }
    }

    if (campaign.status !== 'draft' && campaign.status !== 'scheduled') {
        return { success: false, sent: 0, failed: 0, error: `Campaign status is '${campaign.status}', expected 'draft' or 'scheduled'` }
    }

    // 2. Update status to 'sending'
    await supabase
        .from('campaigns')
        .update({ status: 'sending', sent_at: new Date().toISOString() })
        .eq('id', campaignId)

    // 3. Get target contacts
    const contacts = await getTargetContacts(
        campaign.business_id,
        campaign.target_segment,
        campaign.target_tags
    )

    if (contacts.length === 0) {
        await supabase
            .from('campaigns')
            .update({
                status: 'failed',
                total_recipients: 0,
                completed_at: new Date().toISOString(),
            })
            .eq('id', campaignId)
        return { success: false, sent: 0, failed: 0, error: 'No contacts match the targeting criteria' }
    }

    // 4. Create recipient records
    const recipientRecords = contacts.map(contact => ({
        campaign_id: campaignId,
        contact_id: contact.id,
        phone: contact.phone,
        status: 'pending',
    }))

    await supabase.from('campaign_recipients').insert(recipientRecords)

    // Update total_recipients
    await supabase
        .from('campaigns')
        .update({ total_recipients: contacts.length })
        .eq('id', campaignId)

    // 5. Send messages one by one with rate limiting
    let sentCount = 0
    let failedCount = 0

    for (const contact of contacts) {
        try {
            let result: { success: boolean; messageId?: string; error?: string }

            if (campaign.message_type === 'template' && campaign.template_name) {
                result = await sendTemplateMessage(contact.phone, campaign.template_name, 'fr')
            } else {
                // Personalize message: replace {{name}} with contact name
                const personalizedMessage = campaign.message_content.replace(
                    /\{\{name\}\}/gi,
                    contact.name || 'Client'
                )
                result = await sendTextMessage(contact.phone, personalizedMessage)
            }

            if (result.success) {
                sentCount++
                const { error: updateWithExternalError } = await supabase
                    .from('campaign_recipients')
                    .update({
                        status: 'sent',
                        whatsapp_message_id: result.messageId,
                        external_message_id: result.messageId,
                        sent_at: new Date().toISOString(),
                    })
                    .eq('campaign_id', campaignId)
                    .eq('contact_id', contact.id)

                if (updateWithExternalError && isMissingColumnError(updateWithExternalError, 'external_message_id')) {
                    const { error: updateLegacyError } = await supabase
                        .from('campaign_recipients')
                        .update({
                            status: 'sent',
                            whatsapp_message_id: result.messageId,
                            sent_at: new Date().toISOString(),
                        })
                        .eq('campaign_id', campaignId)
                        .eq('contact_id', contact.id)

                    if (updateLegacyError) {
                        console.error('[Campaigns] Error updating legacy recipient send status:', updateLegacyError)
                    }
                } else if (updateWithExternalError) {
                    console.error('[Campaigns] Error updating recipient send status:', updateWithExternalError)
                }
            } else {
                failedCount++
                await supabase
                    .from('campaign_recipients')
                    .update({
                        status: 'failed',
                        error_message: result.error || 'Send failed',
                    })
                    .eq('campaign_id', campaignId)
                    .eq('contact_id', contact.id)
            }

            // Rate limiting: wait 100ms between messages
            await new Promise(resolve => setTimeout(resolve, 100))

        } catch (err) {
            failedCount++
            console.error(`[Campaigns] Error sending to ${contact.phone}:`, err)
        }
    }

    // 6. Update campaign final status
    const finalStatus = failedCount === contacts.length ? 'failed' : 'sent'

    await supabase
        .from('campaigns')
        .update({
            status: finalStatus,
            sent_count: sentCount,
            failed_count: failedCount,
            completed_at: new Date().toISOString(),
        })
        .eq('id', campaignId)

    return { success: true, sent: sentCount, failed: failedCount }
}

// ─── Campaign Stats ─────────────────────────────────────────────

export interface CampaignStats {
    total: number
    sent: number
    delivered: number
    read: number
    failed: number
    deliveryRate: number
    readRate: number
}

/**
 * Get aggregated stats for a campaign.
 */
export async function getCampaignStats(campaignId: string): Promise<CampaignStats> {
    const supabase = getSupabaseAdmin()

    const { data: campaign } = await supabase
        .from('campaigns')
        .select('total_recipients, sent_count, delivered_count, read_count, failed_count')
        .eq('id', campaignId)
        .single()

    if (!campaign) {
        return { total: 0, sent: 0, delivered: 0, read: 0, failed: 0, deliveryRate: 0, readRate: 0 }
    }

    const total = campaign.total_recipients || 0
    const sent = campaign.sent_count || 0
    const delivered = campaign.delivered_count || 0
    const read = campaign.read_count || 0
    const failed = campaign.failed_count || 0

    return {
        total,
        sent,
        delivered,
        read,
        failed,
        deliveryRate: sent > 0 ? (delivered / sent) * 100 : 0,
        readRate: delivered > 0 ? (read / delivered) * 100 : 0,
    }
}

// ─── Webhook Integration ────────────────────────────────────────

/**
 * Update a campaign recipient's status when a webhook status update
 * arrives for a message that belongs to a campaign.
 * 
 * Called from the WhatsApp webhook handler.
 */
export async function updateCampaignRecipientStatus(
    messageId: string,
    status: string,
    timestamp: string
): Promise<boolean> {
    const supabase = getSupabaseAdmin()
    const normalizedStatus = normalizeDeliveryStatus(status)
    if (!normalizedStatus) {
        return false
    }

    const timestampSeconds = Number(timestamp)
    const tsISO = Number.isFinite(timestampSeconds)
        ? new Date(timestampSeconds * 1000).toISOString()
        : new Date().toISOString()

    // Primary path: bulk sending table (campaign_messages)
    const { data: campaignMessage, error: campaignMessageError } = await supabase
        .from('campaign_messages')
        .select('id, campaign_id, job_id, status')
        .eq('external_message_id', messageId)
        .maybeSingle()

    if (campaignMessageError) {
        console.error('[Campaigns] Error searching campaign_messages by external_message_id:', campaignMessageError)
    }

    if (campaignMessage) {
        const currentStatus = normalizeDeliveryStatus(campaignMessage.status) || 'pending'
        if (shouldApplyStatusTransition(currentStatus, normalizedStatus)) {
            const { error: updateMessageError } = await supabase
                .from('campaign_messages')
                .update(buildCampaignMessageStatusUpdate(normalizedStatus, tsISO))
                .eq('id', campaignMessage.id)

            if (updateMessageError) {
                console.error('[Campaigns] Error updating campaign_messages status:', updateMessageError)
            }
        }

        await recalculateCountersFromCampaignMessages(
            supabase,
            campaignMessage.campaign_id,
            campaignMessage.job_id
        )
        return true
    }

    // Legacy path: campaign_recipients table
    const legacyRecipient = await findLegacyCampaignRecipientByMessageId(supabase, messageId)
    if (!legacyRecipient) {
        return false
    }

    const currentStatus = normalizeDeliveryStatus(legacyRecipient.status) || 'pending'
    if (shouldApplyStatusTransition(currentStatus, normalizedStatus)) {
        const updateData: Record<string, string> = {
            ...buildRecipientStatusUpdate(normalizedStatus, tsISO),
            whatsapp_message_id: legacyRecipient.whatsapp_message_id || messageId,
            external_message_id: messageId,
        }

        const { error: updateWithExternalError } = await supabase
            .from('campaign_recipients')
            .update(updateData)
            .eq('id', legacyRecipient.id)

        if (updateWithExternalError && isMissingColumnError(updateWithExternalError, 'external_message_id')) {
            const { error: updateLegacyError } = await supabase
                .from('campaign_recipients')
                .update({
                    ...buildRecipientStatusUpdate(normalizedStatus, tsISO),
                    whatsapp_message_id: legacyRecipient.whatsapp_message_id || messageId,
                })
                .eq('id', legacyRecipient.id)

            if (updateLegacyError) {
                console.error('[Campaigns] Error updating legacy campaign recipient status:', updateLegacyError)
            }
        } else if (updateWithExternalError) {
            console.error('[Campaigns] Error updating campaign recipient status:', updateWithExternalError)
        }
    }

    await recalculateCountersFromCampaignRecipients(supabase, legacyRecipient.campaign_id)
    return true
}

// ─── Scheduled Campaigns ────────────────────────────────────────

/**
 * Find and send all campaigns that are scheduled for now or earlier.
 * Called by the cron job route.
 */
export async function processScheduledCampaigns(): Promise<{
    processed: number
    results: Array<{ campaignId: string; success: boolean; sent: number; failed: number }>
}> {
    const supabase = getSupabaseAdmin()

    const { data: campaigns, error } = await supabase
        .from('campaigns')
        .select('id')
        .eq('status', 'scheduled')
        .lte('scheduled_at', new Date().toISOString())

    if (error || !campaigns || campaigns.length === 0) {
        return { processed: 0, results: [] }
    }

    const results = []

    for (const campaign of campaigns) {
        const result = await sendCampaign(campaign.id)
        results.push({
            campaignId: campaign.id,
            success: result.success,
            sent: result.sent,
            failed: result.failed,
        })
    }

    return { processed: campaigns.length, results }
}
