export interface SocialAccount {
  id: string
  business_id: string
  platform: string
  account_id: string
  account_name: string | null
  is_active: boolean
  metadata?: Record<string, unknown> | null
  connected_at: string
}

export interface BusinessStats {
  contactsCount: number
  messagesCount: number
  newContactsThisWeek: number
  messagesThisWeek: number
}

export const PLATFORM_ICONS: Record<string, string> = {
  whatsapp: '💬',
  facebook: '📘',
  tiktok: '🎵',
}

export const PLATFORM_COLORS: Record<string, string> = {
  whatsapp: 'bg-green-100 text-green-800 border-green-200',
  facebook: 'bg-blue-100 text-blue-800 border-blue-200',
  tiktok: 'bg-pink-100 text-pink-800 border-pink-200',
}

export const PLATFORM_LABELS: Record<string, string> = {
  whatsapp: 'WhatsApp',
  facebook: 'Facebook',
  tiktok: 'TikTok',
}
