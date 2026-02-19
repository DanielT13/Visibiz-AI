export interface Contact {
  id: string
  business_id: string
  platform: string
  external_id: string | null
  name: string | null
  phone: string | null
  email: string | null
  profile_picture_url: string | null
  notes: string | null
  tags: string[]
  segment: 'new' | 'warm' | 'hot' | 'inactive'
  first_contact_at: string
  last_contact_at: string
  created_at: string
  updated_at: string
}

export type ContactFormData = {
  name: string
  phone: string
  email: string
  notes: string
  tags: string[]
  segment: 'new' | 'warm' | 'hot' | 'inactive'
}

export const SEGMENT_LABELS: Record<string, string> = {
  new: 'Nouveau',
  warm: 'Tiède',
  hot: 'Chaud',
  inactive: 'Inactif',
}

export const SEGMENT_COLORS: Record<string, string> = {
  new: 'bg-blue-100 text-blue-800',
  warm: 'bg-yellow-100 text-yellow-800',
  hot: 'bg-green-100 text-green-800',
  inactive: 'bg-gray-100 text-gray-800',
}

export const PLATFORM_LABELS: Record<string, string> = {
  whatsapp: 'WhatsApp',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  manual: 'Manuel',
}
