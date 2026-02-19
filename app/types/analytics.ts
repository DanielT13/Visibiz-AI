// Analytics types for dashboard statistics

export interface DashboardStats {
  totalContacts: number
  totalMessages: number
  unreadMessages: number
  messagesToday: number
  contactsToday: number
  activeConversations: number
}

export interface MessageStats {
  date: string
  inbound: number
  outbound: number
}

export interface ContactStats {
  date: string
  newContacts: number
}

export interface PlatformStats {
  platform: string
  contacts: number
  messages: number
  label: string
  color: string
}

export interface SegmentStats {
  segment: string
  count: number
  label: string
  color: string
}

export const SEGMENT_COLORS: Record<string, string> = {
  new: 'bg-blue-500',
  warm: 'bg-yellow-500',
  hot: 'bg-green-500',
  inactive: 'bg-gray-400',
}

export const SEGMENT_LABELS: Record<string, string> = {
  new: 'Nouveaux',
  warm: 'Tièdes',
  hot: 'Chauds',
  inactive: 'Inactifs',
}

export const PLATFORM_COLORS: Record<string, string> = {
  whatsapp: 'bg-green-500',
  facebook: 'bg-blue-600',
  tiktok: 'bg-black',
}
