/**
 * WhatsApp Business API Service
 * 
 * This module provides functions to interact with the WhatsApp Business API.
 * It handles message sending, webhook verification, and media handling.
 * 
 * @see https://developers.facebook.com/docs/whatsapp/business-platform-api
 */

import {
  WhatsAppSendMessageRequest,
  WhatsAppSendMessageResponse,
  WhatsAppWebhookPayload,
  WhatsAppErrorResponse,
  WhatsAppMarkAsReadRequest,
  WhatsAppPhoneNumber,
  WhatsAppBusinessProfile,
  WhatsAppWebhookMessage,
  WhatsAppWebhookContact,
  isTextMessage,
} from '@/types/whatsapp'

// Environment variables required for WhatsApp integration
const WHATSAPP_ACCESS_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN
const WHATSAPP_PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID
const WHATSAPP_WEBHOOK_VERIFY_TOKEN = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN
const WHATSAPP_APP_SECRET = process.env.WHATSAPP_APP_SECRET

// WhatsApp API base URL
const WHATSAPP_API_URL = 'https://graph.facebook.com/v18.0'

/**
 * Check if WhatsApp is configured
 */
export function isWhatsAppConfigured(): boolean {
  return !!(WHATSAPP_ACCESS_TOKEN && WHATSAPP_PHONE_NUMBER_ID && WHATSAPP_WEBHOOK_VERIFY_TOKEN)
}

/**
 * Get the webhook verify token
 */
export function getWebhookVerifyToken(): string | undefined {
  return WHATSAPP_WEBHOOK_VERIFY_TOKEN
}

/**
 * Verify webhook challenge from Meta
 * 
 * When Meta first registers a webhook, it sends a GET request with:
 * - hub.mode: 'subscribe'
 * - hub.challenge: a random string to echo back
 * - hub.verify_token: the token we set in the app settings
 * 
 * @param mode - The hub.mode parameter
 * @param token - The hub.verify_token parameter
 * @param challenge - The hub.challenge parameter to echo back
 * @returns The challenge string if verification succeeds, null otherwise
 */
export function verifyWebhookChallenge(
  mode: string | null,
  token: string | null,
  challenge: string | null
): string | null {
  if (mode !== 'subscribe') {
    console.log('[WhatsApp] Invalid mode:', mode)
    return null
  }

  if (token !== WHATSAPP_WEBHOOK_VERIFY_TOKEN) {
    console.log('[WhatsApp] Invalid verify token')
    return null
  }

  if (!challenge) {
    console.log('[WhatsApp] Missing challenge')
    return null
  }

  console.log('[WhatsApp] Webhook verified successfully')
  return challenge
}

/**
 * Validate webhook signature using app secret
 * 
 * Meta signs every webhook POST request with a signature in the
 * X-Hub-Signature-256 header. We should validate this to ensure
 * the request is genuinely from Meta.
 * 
 * @param payload - The raw request body as string
 * @param signature - The X-Hub-Signature-256 header value
 * @returns true if signature is valid
 */
export async function validateWebhookSignature(
  payload: string,
  signature: string
): Promise<boolean> {
  if (!WHATSAPP_APP_SECRET) {
    console.warn('[WhatsApp] App secret not configured, skipping signature validation')
    return true // Skip validation if not configured
  }

  const expectedSignature = await generateSignature(payload, WHATSAPP_APP_SECRET)
  const receivedSignature = signature.replace('sha256=', '')

  if (expectedSignature !== receivedSignature) {
    console.log('[WhatsApp] Invalid webhook signature')
    return false
  }

  return true
}

/**
 * Generate HMAC-SHA256 signature
 */
async function generateSignature(payload: string, secret: string): Promise<string> {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(payload)
  )
  
  // Convert to hex string
  return Array.from(new Uint8Array(signature))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * Parse webhook payload
 * 
 * @param payload - The raw webhook payload
 * @returns Parsed webhook data or null if invalid
 */
export function parseWebhookPayload(payload: unknown): WhatsAppWebhookPayload | null {
  try {
    if (!payload || typeof payload !== 'object') {
      return null
    }

    const data = payload as WhatsAppWebhookPayload

    if (data.object !== 'whatsapp_business_account') {
      console.log('[WhatsApp] Invalid webhook object type:', data.object)
      return null
    }

    if (!data.entry || !Array.isArray(data.entry) || data.entry.length === 0) {
      console.log('[WhatsApp] No entries in webhook payload')
      return null
    }

    return data
  } catch (error) {
    console.error('[WhatsApp] Error parsing webhook payload:', error)
    return null
  }
}

/**
 * Extract messages from webhook payload
 * 
 * @param payload - The parsed webhook payload
 * @returns Array of messages with contact info
 */
export function extractMessagesFromPayload(
  payload: WhatsAppWebhookPayload
): Array<{ message: WhatsAppWebhookMessage; contact?: WhatsAppWebhookContact }> {
  const messages: Array<{ message: WhatsAppWebhookMessage; contact?: WhatsAppWebhookContact }> = []

  for (const entry of payload.entry) {
    for (const change of entry.changes) {
      if (change.field !== 'messages') continue

      const { value } = change

      if (!value.messages || value.messages.length === 0) continue

      // Create a map of contacts by wa_id for quick lookup
      const contactMap = new Map<string, WhatsAppWebhookContact>()
      if (value.contacts) {
        for (const contact of value.contacts) {
          contactMap.set(contact.wa_id, contact)
        }
      }

      // Pair messages with their contacts
      for (const message of value.messages) {
        const contact = contactMap.get(message.from)
        messages.push({ message, contact })
      }
    }
  }

  return messages
}

/**
 * Extract status updates from webhook payload
 */
export function extractStatusUpdatesFromPayload(
  payload: WhatsAppWebhookPayload
): Array<{ status: string; messageId: string; recipientId: string; timestamp: string }> {
  const statuses: Array<{ status: string; messageId: string; recipientId: string; timestamp: string }> = []

  for (const entry of payload.entry) {
    for (const change of entry.changes) {
      if (change.field !== 'messages') continue

      const { value } = change

      if (!value.statuses || value.statuses.length === 0) continue

      for (const statusUpdate of value.statuses) {
        statuses.push({
          status: statusUpdate.status,
          messageId: statusUpdate.id,
          recipientId: statusUpdate.recipient_id,
          timestamp: statusUpdate.timestamp,
        })
      }
    }
  }

  return statuses
}

/**
 * Send a WhatsApp message
 * 
 * @param message - The message to send
 * @returns The API response or error
 */
export async function sendWhatsAppMessage(
  message: WhatsAppSendMessageRequest
): Promise<{ success: boolean; data?: WhatsAppSendMessageResponse; error?: string }> {
  if (!WHATSAPP_ACCESS_TOKEN || !WHATSAPP_PHONE_NUMBER_ID) {
    return { success: false, error: 'WhatsApp not configured' }
  }

  try {
    const url = `${WHATSAPP_API_URL}/${WHATSAPP_PHONE_NUMBER_ID}/messages`

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        ...message,
      }),
    })

    const data = await response.json()

    if (!response.ok) {
      const error = data as WhatsAppErrorResponse
      console.error('[WhatsApp] Send message error:', error.error?.message)
      return { success: false, error: error.error?.message || 'Failed to send message' }
    }

    return { success: true, data: data as WhatsAppSendMessageResponse }
  } catch (error) {
    console.error('[WhatsApp] Send message exception:', error)
    return { success: false, error: 'Failed to send message' }
  }
}

/**
 * Send a text message
 * 
 * @param to - Recipient phone number (with country code, no + sign)
 * @param text - Message text
 * @param previewUrl - Whether to show URL previews
 */
export async function sendTextMessage(
  to: string,
  text: string,
  previewUrl: boolean = false
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const result = await sendWhatsAppMessage({
    type: 'text',
    to,
    text: {
      body: text,
      preview_url: previewUrl,
    },
  })

  if (result.success && result.data) {
    return {
      success: true,
      messageId: result.data.messages[0]?.id,
    }
  }

  return { success: false, error: result.error }
}

// Template component types
interface TemplateComponent {
  type: 'header' | 'body' | 'button'
  parameters: Array<{
    type: 'text' | 'image' | 'document' | 'video'
    text?: string
    image?: { id: string; link?: string }
    document?: { id: string; link?: string }
    video?: { id: string; link?: string }
  }>
}

/**
 * Send a template message
 * 
 * Template messages are required for initiating conversations with customers
 * who haven't messaged you in the last 24 hours.
 * 
 * @param to - Recipient phone number
 * @param templateName - The approved template name
 * @param languageCode - Language code (e.g., 'en', 'fr')
 * @param components - Optional template components
 */
export async function sendTemplateMessage(
  to: string,
  templateName: string,
  languageCode: string = 'en',
  components?: TemplateComponent[]
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const result = await sendWhatsAppMessage({
    type: 'template',
    to,
    template: {
      name: templateName,
      language: { code: languageCode },
      components,
    },
  })

  if (result.success && result.data) {
    return {
      success: true,
      messageId: result.data.messages[0]?.id,
    }
  }

  return { success: false, error: result.error }
}

/**
 * Mark a message as read
 * 
 * This helps improve customer experience by showing read receipts.
 * 
 * @param messageId - The message ID to mark as read
 */
export async function markMessageAsRead(
  messageId: string
): Promise<{ success: boolean; error?: string }> {
  if (!WHATSAPP_ACCESS_TOKEN || !WHATSAPP_PHONE_NUMBER_ID) {
    return { success: false, error: 'WhatsApp not configured' }
  }

  try {
    const url = `${WHATSAPP_API_URL}/${WHATSAPP_PHONE_NUMBER_ID}/messages`

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        status: 'read',
        message_id: messageId,
      } as WhatsAppMarkAsReadRequest),
    })

    if (!response.ok) {
      const data = await response.json() as WhatsAppErrorResponse
      return { success: false, error: data.error?.message }
    }

    return { success: true }
  } catch (error) {
    console.error('[WhatsApp] Mark as read exception:', error)
    return { success: false, error: 'Failed to mark message as read' }
  }
}

/**
 * Download media from WhatsApp
 * 
 * @param mediaId - The media ID from a message
 * @returns The media URL and mime type
 */
export async function getMediaUrl(
  mediaId: string
): Promise<{ success: boolean; url?: string; mimeType?: string; error?: string }> {
  if (!WHATSAPP_ACCESS_TOKEN) {
    return { success: false, error: 'WhatsApp not configured' }
  }

  try {
    const url = `${WHATSAPP_API_URL}/${mediaId}`

    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
      },
    })

    if (!response.ok) {
      return { success: false, error: 'Failed to get media URL' }
    }

    const data = await response.json()
    return {
      success: true,
      url: data.url,
      mimeType: data.mime_type,
    }
  } catch (error) {
    console.error('[WhatsApp] Get media URL exception:', error)
    return { success: false, error: 'Failed to get media URL' }
  }
}

/**
 * Download media content
 * 
 * @param mediaUrl - The URL returned by getMediaUrl
 * @returns The media content as ArrayBuffer
 */
export async function downloadMedia(
  mediaUrl: string
): Promise<{ success: boolean; data?: ArrayBuffer; error?: string }> {
  if (!WHATSAPP_ACCESS_TOKEN) {
    return { success: false, error: 'WhatsApp not configured' }
  }

  try {
    const response = await fetch(mediaUrl, {
      headers: {
        'Authorization': `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
      },
    })

    if (!response.ok) {
      return { success: false, error: 'Failed to download media' }
    }

    const data = await response.arrayBuffer()
    return { success: true, data }
  } catch (error) {
    console.error('[WhatsApp] Download media exception:', error)
    return { success: false, error: 'Failed to download media' }
  }
}

/**
 * Get phone number information
 */
export async function getPhoneNumberInfo(): Promise<{
  success: boolean
  data?: WhatsAppPhoneNumber
  error?: string
}> {
  if (!WHATSAPP_ACCESS_TOKEN || !WHATSAPP_PHONE_NUMBER_ID) {
    return { success: false, error: 'WhatsApp not configured' }
  }

  try {
    const url = `${WHATSAPP_API_URL}/${WHATSAPP_PHONE_NUMBER_ID}`

    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
      },
    })

    if (!response.ok) {
      return { success: false, error: 'Failed to get phone number info' }
    }

    const data = await response.json()
    return { success: true, data }
  } catch (error) {
    console.error('[WhatsApp] Get phone number info exception:', error)
    return { success: false, error: 'Failed to get phone number info' }
  }
}

/**
 * Get business profile
 */
export async function getBusinessProfile(): Promise<{
  success: boolean
  data?: WhatsAppBusinessProfile
  error?: string
}> {
  if (!WHATSAPP_ACCESS_TOKEN || !WHATSAPP_PHONE_NUMBER_ID) {
    return { success: false, error: 'WhatsApp not configured' }
  }

  try {
    const url = `${WHATSAPP_API_URL}/${WHATSAPP_PHONE_NUMBER_ID}/whatsapp_business_profile`

    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
      },
    })

    if (!response.ok) {
      return { success: false, error: 'Failed to get business profile' }
    }

    const data = await response.json()
    return { success: true, data: data.data }
  } catch (error) {
    console.error('[WhatsApp] Get business profile exception:', error)
    return { success: false, error: 'Failed to get business profile' }
  }
}

/**
 * Format phone number for WhatsApp
 * 
 * WhatsApp expects phone numbers in international format without the + sign.
 * E.g., +228 90 12 34 56 becomes 22890123456
 * 
 * @param phone - Phone number in any format
 * @returns Formatted phone number
 */
export function formatPhoneNumber(phone: string): string {
  // Remove all non-numeric characters
  let formatted = phone.replace(/\D/g, '')

  // If it starts with 00, replace with nothing (it's the international prefix)
  if (formatted.startsWith('00')) {
    formatted = formatted.substring(2)
  }

  // For Togo numbers without country code, add 228
  if (formatted.length === 8 && formatted.startsWith('9')) {
    formatted = '228' + formatted
  }

  return formatted
}

/**
 * Get contact name from webhook data
 */
export function getContactName(contact?: WhatsAppWebhookContact): string {
  if (!contact) return 'Unknown'
  return contact.profile?.name || contact.wa_id || 'Unknown'
}

/**
 * Get message content as string
 */
export function getMessageContent(message: WhatsAppWebhookMessage): string {
  switch (message.type) {
    case 'text':
      return message.text?.body || ''
    case 'image':
      return message.image?.caption || '[Image]'
    case 'video':
      return message.video?.caption || '[Video]'
    case 'audio':
      return message.audio?.voice ? '[Voice Message]' : '[Audio]'
    case 'document':
      return message.document?.caption || message.document?.filename || '[Document]'
    case 'location':
      return message.location ? `Location: ${message.location.name || `${message.location.latitude}, ${message.location.longitude}`}` : '[Location]'
    default:
      return `[${message.type}]`
  }
}

/**
 * Check if message is a text message
 */
export { isTextMessage }