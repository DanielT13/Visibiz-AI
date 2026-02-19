export interface Message {
  id: string
  business_id: string
  contact_id: string
  social_account_id: string | null
  platform: string
  direction: 'inbound' | 'outbound'
  message_type: string
  content: string | null
  media_url: string | null
  status: string
  external_message_id: string | null
  sent_at: string
  delivered_at: string | null
  read_at: string | null
  created_at: string
}

export interface Conversation {
  contact_id: string
  contact_name: string | null
  contact_phone: string | null
  platform: string
  last_message: string | null
  last_message_at: string | null
  unread_count: number
  messages: Message[]
}

export interface ConversationWithContact {
  contact: {
    id: string
    name: string | null
    phone: string | null
    profile_picture_url: string | null
  }
  lastMessage: Message | null
  unreadCount: number
}

export const STATUS_LABELS: Record<string, string> = {
  sent: 'Envoyé',
  delivered: 'Délivré',
  read: 'Lu',
  failed: 'Échec',
}

export const STATUS_COLORS: Record<string, string> = {
  sent: 'text-gray-500',
  delivered: 'text-blue-500',
  read: 'text-green-500',
  failed: 'text-red-500',
}

export const DIRECTION_LABELS: Record<string, string> = {
  inbound: 'Reçu',
  outbound: 'Envoyé',
}
