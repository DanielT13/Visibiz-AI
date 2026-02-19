/**
 * WhatsApp Business API Types
 * 
 * These types define the structure of WhatsApp API requests and responses.
 * Based on WhatsApp Business API v18.0
 */

// Message status types
export type WhatsAppMessageStatus = 'sent' | 'delivered' | 'read' | 'failed'

// Message direction
export type WhatsAppMessageDirection = 'inbound' | 'outbound'

// Message types
export type WhatsAppMessageType = 'text' | 'image' | 'video' | 'audio' | 'document' | 'template' | 'interactive' | 'location'

// Contact profile
export interface WhatsAppContactProfile {
  name?: string
}

// Contact in webhook payload
export interface WhatsAppWebhookContact {
  wa_id: string // Phone number
  profile?: WhatsAppContactProfile
}

// Text message content
export interface WhatsAppTextContent {
  body: string
}

// Image message content
export interface WhatsAppImageContent {
  id?: string
  link?: string
  caption?: string
  mime_type?: string
  sha256?: string
}

// Video message content
export interface WhatsAppVideoContent {
  id?: string
  link?: string
  caption?: string
  mime_type?: string
  sha256?: string
}

// Audio message content
export interface WhatsAppAudioContent {
  id?: string
  link?: string
  mime_type?: string
  sha256?: string
  voice?: boolean
}

// Document message content
export interface WhatsAppDocumentContent {
  id?: string
  link?: string
  caption?: string
  filename?: string
  mime_type?: string
  sha256?: string
}

// Location message content
export interface WhatsAppLocationContent {
  latitude: number
  longitude: number
  name?: string
  address?: string
}

// Message in webhook payload
export interface WhatsAppWebhookMessage {
  from: string // Phone number
  id: string // Message ID (wamid.xxx)
  type: WhatsAppMessageType
  text?: WhatsAppTextContent
  image?: WhatsAppImageContent
  video?: WhatsAppVideoContent
  audio?: WhatsAppAudioContent
  document?: WhatsAppDocumentContent
  location?: WhatsAppLocationContent
  timestamp: string
  context?: {
    forwarded?: boolean
    from?: string
    id?: string
  }
}

// Status update in webhook payload
export interface WhatsAppStatusUpdate {
  id: string
  status: WhatsAppMessageStatus
  timestamp: string
  recipient_id: string
  conversation?: {
    id: string
    origin: {
      type: 'user_initiated' | 'business_initiated'
    }
  }
  pricing?: {
    billable: boolean
    pricing_model: 'CBP'
    category: 'business_initiated' | 'user_initiated' | 'referral_conversion'
  }
  errors?: Array<{
    code: number
    title: string
    message: string
  }>
}

// Value object in webhook changes
export interface WhatsAppWebhookValue {
  messaging_product: 'whatsapp'
  metadata: {
    display_phone_number: string
    phone_number_id: string
  }
  contacts?: WhatsAppWebhookContact[]
  messages?: WhatsAppWebhookMessage[]
  statuses?: WhatsAppStatusUpdate[]
}

// Change object in webhook entry
export interface WhatsAppWebhookChange {
  field: 'messages' | 'message_template_status_update' | 'phone_number_name_update'
  value: WhatsAppWebhookValue
}

// Entry in webhook payload
export interface WhatsAppWebhookEntry {
  id: string
  changes: WhatsAppWebhookChange[]
}

// Full webhook payload
export interface WhatsAppWebhookPayload {
  object: 'whatsapp_business_account'
  entry: WhatsAppWebhookEntry[]
}

// Send message request types
export interface WhatsAppSendTextMessage {
  type: 'text'
  to: string
  text: {
    body: string
    preview_url?: boolean
  }
}

export interface WhatsAppSendImageMessage {
  type: 'image'
  to: string
  image: {
    id?: string
    link?: string
    caption?: string
  }
}

export interface WhatsAppSendDocumentMessage {
  type: 'document'
  to: string
  document: {
    id?: string
    link?: string
    caption?: string
    filename?: string
  }
}

export interface WhatsAppSendTemplateMessage {
  type: 'template'
  to: string
  template: {
    name: string
    language: {
      code: string
    }
    components?: Array<{
      type: 'header' | 'body' | 'button'
      parameters: Array<{
        type: 'text' | 'image' | 'document' | 'video'
        text?: string
        image?: { id: string; link?: string }
        document?: { id: string; link?: string }
        video?: { id: string; link?: string }
      }>
    }>
  }
}

export type WhatsAppSendMessageRequest = 
  | WhatsAppSendTextMessage 
  | WhatsAppSendImageMessage 
  | WhatsAppSendDocumentMessage
  | WhatsAppSendTemplateMessage

// Send message response
export interface WhatsAppSendMessageResponse {
  messaging_product: 'whatsapp'
  contacts: Array<{
    input: string
    wa_id: string
  }>
  messages: Array<{
    id: string
  }>
}

// Error response
export interface WhatsAppErrorResponse {
  error: {
    message: string
    type: string
    code: number
    error_subcode?: number
    fbtrace_id?: string
  }
}

// Mark as read request
export interface WhatsAppMarkAsReadRequest {
  messaging_product: 'whatsapp'
  status: 'read'
  message_id: string
}

// Template message for business
export interface WhatsAppTemplate {
  name: string
  language: string
  category: 'AUTHENTICATION' | 'MARKETING' | 'UTILITY'
  status: 'APPROVED' | 'PENDING' | 'REJECTED'
  components: Array<{
    type: 'HEADER' | 'BODY' | 'FOOTER' | 'BUTTONS'
    text?: string
    format?: 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT'
    buttons?: Array<{
      type: 'PHONE_NUMBER' | 'URL' | 'QUICK_REPLY'
      text: string
      phone_number?: string
      url?: string
    }>
  }>
}

// Phone number info
export interface WhatsAppPhoneNumber {
  display_phone_number: string
  id: string
  quality_rating?: 'HIGH' | 'MEDIUM' | 'LOW'
  verified_name?: string
  code_verification_status?: 'EXPIRED' | 'NOT_VERIFIED' | 'VERIFIED'
}

// Business profile
export interface WhatsAppBusinessProfile {
  about?: string
  address?: string
  description?: string
  email?: string
  industry?: string
  profile_picture_url?: string
  websites?: string[]
}

// Helper type guards
export function isTextMessage(message: WhatsAppWebhookMessage): message is WhatsAppWebhookMessage & { text: WhatsAppTextContent } {
  return message.type === 'text' && message.text !== undefined
}

export function isImageMessage(message: WhatsAppWebhookMessage): message is WhatsAppWebhookMessage & { image: WhatsAppImageContent } {
  return message.type === 'image' && message.image !== undefined
}

export function isStatusUpdate(value: WhatsAppWebhookValue): value is WhatsAppWebhookValue & { statuses: WhatsAppStatusUpdate[] } {
  return value.statuses !== undefined && value.statuses.length > 0
}

export function hasMessages(value: WhatsAppWebhookValue): value is WhatsAppWebhookValue & { messages: WhatsAppWebhookMessage[] } {
  return value.messages !== undefined && value.messages.length > 0
}
