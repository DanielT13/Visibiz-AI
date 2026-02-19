// Profile types for user settings

export interface Profile {
  id: string
  email: string
  full_name: string | null
  avatar_url: string | null
  phone: string | null
  created_at: string
  updated_at: string
}

export interface ProfileFormData {
  full_name: string
  phone: string
  avatar_url: string | null
}

export interface NotificationSettings {
  email_notifications: boolean
  push_notifications: boolean
  message_alerts: boolean
  weekly_report: boolean
}

export interface UserSettings {
  language: string
  timezone: string
  theme: 'light' | 'dark' | 'system'
  notifications: NotificationSettings
}

export const LANGUAGE_OPTIONS = [
  { value: 'fr', label: 'Français' },
  { value: 'en', label: 'English' },
]

export const TIMEZONE_OPTIONS = [
  { value: 'Africa/Lome', label: 'Lomé (GMT+0)' },
  { value: 'Europe/Paris', label: 'Paris (GMT+1)' },
  { value: 'Africa/Dakar', label: 'Dakar (GMT+0)' },
  { value: 'Africa/Abidjan', label: 'Abidjan (GMT+0)' },
  { value: 'Africa/Lagos', label: 'Lagos (GMT+1)' },
]

export const THEME_OPTIONS = [
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
  { value: 'system', label: 'Système' },
]
