/**
 * WhatsApp Webhook API Endpoint
 * 
 * This endpoint handles webhook requests from the WhatsApp Business API.
 * It processes:
 * - Webhook verification (GET) - Meta verifies the webhook URL
 * - Incoming messages (POST) - Messages sent by users to the business
 * - Message status updates (POST) - Delivery/read receipts
 * 
 * @see https://developers.facebook.com/docs/whatsapp/business-platform-api/guides/set-up-webhooks
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import {
  verifyWebhookChallenge,
  parseWebhookPayload,
  extractMessagesFromPayload,
  extractStatusUpdatesFromPayload,
  validateWebhookSignature,
  getContactName,
  getMessageContent,
  formatPhoneNumber,
} from '@/lib/whatsapp'
import type { WhatsAppWebhookMessage, WhatsAppWebhookContact, WhatsAppWebhookPayload } from '@/types/whatsapp'
import { updateCampaignRecipientStatus } from '@/lib/campaigns'

// Supabase client for server-side operations
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

// Create Supabase admin client for webhook operations
// We use the service role key because webhooks don't have user auth
function getSupabaseAdmin() {
  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}

type WebhookRoutingMetadata = {
  phoneNumberIds: Set<string>
  displayPhoneNumbers: Set<string>
}

type SocialAccountRow = {
  business_id: string
  account_id: string
  metadata: Record<string, unknown> | null
  connected_at: string | null
}

function extractRoutingMetadata(payload: WhatsAppWebhookPayload): WebhookRoutingMetadata {
  const phoneNumberIds = new Set<string>()
  const displayPhoneNumbers = new Set<string>()

  for (const entry of payload.entry) {
    for (const change of entry.changes) {
      if (change.field !== 'messages') continue
      const metadata = change.value?.metadata
      if (!metadata) continue

      if (metadata.phone_number_id) {
        phoneNumberIds.add(metadata.phone_number_id)
      }

      if (metadata.display_phone_number) {
        displayPhoneNumbers.add(formatPhoneNumber(metadata.display_phone_number))
      }
    }
  }

  return { phoneNumberIds, displayPhoneNumbers }
}

async function resolveBusinessIdForWebhook(payload: WhatsAppWebhookPayload): Promise<string | null> {
  const supabase = getSupabaseAdmin()
  const routingMetadata = extractRoutingMetadata(payload)

  const { data: socialAccounts, error } = await supabase
    .from('social_accounts')
    .select('business_id, account_id, metadata, connected_at')
    .eq('platform', 'whatsapp')
    .eq('is_active', true)

  if (error) {
    console.error('[WhatsApp Webhook] Error loading social accounts for routing:', error)
    return null
  }

  const accounts = (socialAccounts || []) as SocialAccountRow[]
  if (accounts.length === 0) {
    return null
  }

  const matches = accounts
    .map((account) => {
      const accountIdRaw = typeof account.account_id === 'string' ? account.account_id.trim() : ''
      const accountIdPhone = accountIdRaw ? formatPhoneNumber(accountIdRaw) : ''
      const metadata = account.metadata || {}
      const metadataPhoneNumberId = typeof metadata.phone_number_id === 'string' ? metadata.phone_number_id : ''
      const metadataDisplayPhoneRaw = typeof metadata.display_phone_number === 'string' ? metadata.display_phone_number : ''
      const metadataDisplayPhone = metadataDisplayPhoneRaw ? formatPhoneNumber(metadataDisplayPhoneRaw) : ''

      let score = 0

      if (accountIdRaw && routingMetadata.phoneNumberIds.has(accountIdRaw)) score += 100
      if (metadataPhoneNumberId && routingMetadata.phoneNumberIds.has(metadataPhoneNumberId)) score += 100
      if (accountIdPhone && routingMetadata.displayPhoneNumbers.has(accountIdPhone)) score += 50
      if (metadataDisplayPhone && routingMetadata.displayPhoneNumbers.has(metadataDisplayPhone)) score += 50

      return {
        businessId: account.business_id,
        score,
        connectedAt: account.connected_at || '',
      }
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      return b.connectedAt.localeCompare(a.connectedAt)
    })

  if (matches.length > 0) {
    return matches[0].businessId
  }

  // Safe fallback when only one active WhatsApp account exists.
  if (accounts.length === 1) {
    return accounts[0].business_id
  }

  return null
}

/**
 * GET /api/webhooks/whatsapp
 * 
 * Webhook verification endpoint
 * Meta sends a GET request to verify the webhook URL during setup.
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams

  const mode = searchParams.get('hub.mode')
  const token = searchParams.get('hub.verify_token')
  const challenge = searchParams.get('hub.challenge')

  console.log('[WhatsApp Webhook] Verification request received', { mode })

  const challengeResponse = verifyWebhookChallenge(mode, token, challenge)

  if (challengeResponse) {
    // Return the challenge as plain text (Meta expects this exact format)
    return new NextResponse(challengeResponse, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain',
      },
    })
  }

  // Verification failed
  return NextResponse.json(
    { error: 'Verification failed' },
    { status: 403 }
  )
}

/**
 * POST /api/webhooks/whatsapp
 * 
 * Webhook endpoint for receiving messages and status updates
 */
export async function POST(request: NextRequest) {
  try {
    // Get raw body for signature validation
    const rawBody = await request.text()
    const signature = request.headers.get('x-hub-signature-256') || ''

    // Validate webhook signature (optional but recommended for production)
    const isValidSignature = await validateWebhookSignature(rawBody, signature)
    if (!isValidSignature) {
      console.warn('[WhatsApp Webhook] Invalid signature')
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }

    // Parse the JSON payload
    let payload
    try {
      payload = JSON.parse(rawBody)
    } catch {
      console.error('[WhatsApp Webhook] Invalid JSON payload')
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
    }

    // Parse and validate webhook payload
    const webhookData = parseWebhookPayload(payload)
    if (!webhookData) {
      console.log('[WhatsApp Webhook] Invalid payload structure')
      return NextResponse.json({ status: 'ignored' }, { status: 200 })
    }

    // Extract messages from payload
    const messages = extractMessagesFromPayload(webhookData)
    const statusUpdates = extractStatusUpdatesFromPayload(webhookData)
    const routedBusinessId = await resolveBusinessIdForWebhook(webhookData)

    console.log('[WhatsApp Webhook] Received', {
      messages: messages.length,
      statusUpdates: statusUpdates.length,
      routedBusinessId,
    })

    // Process incoming messages
    for (const { message, contact } of messages) {
      await processIncomingMessage(message, contact, routedBusinessId)
    }

    // Process status updates
    for (const statusUpdate of statusUpdates) {
      await processStatusUpdate(statusUpdate)
    }

    // Always return 200 to acknowledge receipt
    return NextResponse.json({ status: 'received' }, { status: 200 })
  } catch (error) {
    console.error('[WhatsApp Webhook] Error processing webhook:', error)
    // Still return 200 to prevent Meta from retrying
    return NextResponse.json({ status: 'error' }, { status: 200 })
  }
}

/**
 * Process an incoming WhatsApp message
 */
async function processIncomingMessage(
  message: WhatsAppWebhookMessage,
  contact?: WhatsAppWebhookContact,
  routedBusinessId?: string | null
) {
  const supabase = getSupabaseAdmin()

  try {
    const phoneNumber = formatPhoneNumber(message.from)
    const contactName = getContactName(contact)
    const messageContent = getMessageContent(message)
    const businessId = routedBusinessId || null

    if (!businessId) {
      console.warn('[WhatsApp Webhook] Unable to route message to a business, message ignored')
      return
    }

    console.log('[WhatsApp Webhook] Processing message from:', phoneNumber, contactName)

    // Find or create a contact for this phone number
    let contactId: string | null = null

    const { data: existingContact, error: _contactError } = await supabase
      .from('contacts')
      .select('id')
      .eq('business_id', businessId)
      .eq('phone', phoneNumber)
      .single()

    if (existingContact) {
      contactId = existingContact.id
    } else {
      // Create a new contact
      const { data: newContact, error: createError } = await supabase
        .from('contacts')
        .insert({
          business_id: businessId,
          platform: 'whatsapp',
          external_id: phoneNumber,
          name: contactName,
          phone: phoneNumber,
          segment: 'new',
          first_contact_at: new Date().toISOString(),
          last_contact_at: new Date().toISOString(),
        })
        .select('id')
        .single()

      if (createError) {
        console.error('[WhatsApp Webhook] Error creating contact:', createError)
      } else {
        contactId = newContact?.id || null
      }
    }

    if (!contactId) {
      console.error('[WhatsApp Webhook] Missing contact ID, skipping message insert')
      return
    }

    await supabase
      .from('contacts')
      .update({
        name: contactName,
        last_contact_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', contactId)

    // Store the message
    const { error: messageError } = await supabase
      .from('messages')
      .insert({
        business_id: businessId,
        contact_id: contactId,
        platform: 'whatsapp',
        external_message_id: message.id,
        direction: 'inbound',
        message_type: message.type,
        content: messageContent,
        status: 'read',
        sent_at: new Date(parseInt(message.timestamp) * 1000).toISOString(),
      })

    if (messageError) {
      console.error('[WhatsApp Webhook] Error storing message:', messageError)
    } else {
      console.log('[WhatsApp Webhook] Message stored successfully')
    }

    // Update daily stats
    await updateDailyStats(supabase, businessId, 'messages_received')
  } catch (error) {
    console.error('[WhatsApp Webhook] Error processing message:', error)
  }
}

/**
 * Process a message status update
 */
async function processStatusUpdate(statusUpdate: {
  status: string
  messageId: string
  recipientId: string
  timestamp: string
}) {
  const supabase = getSupabaseAdmin()

  try {
    console.log('[WhatsApp Webhook] Processing status update:', statusUpdate.status, 'for message:', statusUpdate.messageId)

    // Update the message status
    const { error } = await supabase
      .from('messages')
      .update({
        status: statusUpdate.status,
        delivered_at: statusUpdate.status === 'delivered'
          ? new Date(parseInt(statusUpdate.timestamp) * 1000).toISOString()
          : undefined,
        read_at: statusUpdate.status === 'read'
          ? new Date(parseInt(statusUpdate.timestamp) * 1000).toISOString()
          : undefined,
      })
      .eq('external_message_id', statusUpdate.messageId)

    if (error) {
      console.error('[WhatsApp Webhook] Error updating message status:', error)
    } else {
      console.log('[WhatsApp Webhook] Status updated successfully')
    }

    // Also update campaign recipient status if this message belongs to a campaign
    await updateCampaignRecipientStatus(
      statusUpdate.messageId,
      statusUpdate.status,
      statusUpdate.timestamp
    )
  } catch (error) {
    console.error('[WhatsApp Webhook] Error processing status update:', error)
  }
}

/**
 * Update daily statistics
 */
async function updateDailyStats(
  supab: ReturnType<typeof getSupabaseAdmin>,
  businessId: string,
  metric: string
) {
  const today = new Date().toISOString().split('T')[0]

  try {
    // Try to insert a new record, or update if exists
    const { error } = await supab.rpc('increment_daily_stat', {
      p_business_id: businessId,
      p_date: today,
      p_metric: metric,
    })

    if (error) {
      // If the RPC doesn't exist, try a direct upsert
      const { data: existing } = await supab
        .from('daily_stats')
        .select('*')
        .eq('business_id', businessId)
        .eq('stats_date', today)
        .eq('platform', 'whatsapp')
        .single()

      if (existing) {
        await supab
          .from('daily_stats')
          .update({
            [metric]: (existing[metric as keyof typeof existing] as number || 0) + 1,
          })
          .eq('id', existing.id)
      } else {
        await supab
          .from('daily_stats')
          .insert({
            business_id: businessId,
            stats_date: today,
            platform: 'whatsapp',
            [metric]: 1,
          })
      }
    }
  } catch (error) {
    console.error('[WhatsApp Webhook] Error updating daily stats:', error)
  }
}
