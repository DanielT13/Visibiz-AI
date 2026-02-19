// Database types for Visibiz AI
// These should be auto-generated from Supabase in production

export interface Profile {
  id: string
  email: string
  full_name?: string
  avatar_url?: string
  phone?: string
  created_at: string
  updated_at: string
}

export interface Business {
  id: string
  owner_id: string
  name: string
  slug?: string
  description?: string
  phone?: string
  city: string
  country: string
  timezone: string
  plan: 'free' | 'start' | 'growth'
  status: 'active' | 'suspended' | 'deleted'
  settings: Record<string, unknown>
  created_at: string
  updated_at: string
}

export interface SocialAccount {
  id: string
  business_id: string
  platform: 'whatsapp' | 'facebook' | 'tiktok'
  account_id: string
  account_name?: string
  access_token?: string
  refresh_token?: string
  token_expires_at?: string
  is_active: boolean
  metadata?: Record<string, unknown>
  connected_at: string
  created_at: string
  updated_at: string
}

export interface Contact {
  id: string
  business_id: string
  platform: string
  external_id: string
  name?: string
  phone?: string
  email?: string
  profile_picture_url?: string
  notes?: string
  tags: string[]
  segment: 'new' | 'warm' | 'hot' | 'inactive'
  first_contact_at: string
  last_contact_at: string
  created_at: string
  updated_at: string
}

export interface Message {
  id: string
  business_id: string
  contact_id: string
  social_account_id?: string
  platform: string
  direction: 'inbound' | 'outbound'
  message_type: 'text' | 'image' | 'video' | 'audio' | 'file'
  content?: string
  media_url?: string
  media_type?: string
  status: 'sent' | 'delivered' | 'read' | 'failed'
  external_message_id?: string
  sent_at: string
  delivered_at?: string
  read_at?: string
  created_at: string
}

export interface Post {
  id: string
  business_id: string
  social_account_id?: string
  platform: string
  post_type: 'reel' | 'story' | 'feed' | 'carousel'
  content: string
  media_url?: string
  media_type?: string
  hashtags: string[]
  mentions: string[]
  status: 'draft' | 'scheduled' | 'published' | 'archived'
  scheduled_at?: string
  published_at?: string
  external_post_id?: string
  engagement_count: number
  created_at: string
  updated_at: string
}

export interface DailyStat {
  id: string
  business_id: string
  stats_date: string
  platform: string
  messages_received: number
  messages_sent: number
  new_contacts: number
  post_engagements: number
  created_at: string
}

export interface Subscription {
  id: string
  business_id: string
  plan_type: 'free' | 'start' | 'growth'
  status: 'active' | 'paused' | 'cancelled'
  current_period_start: string
  current_period_end: string
  auto_renew: boolean
  created_at: string
  updated_at: string
  cancelled_at?: string
}

export interface Payment {
  id: string
  business_id: string
  subscription_id?: string
  amount_xof: number
  currency: string
  provider: 'tmoney' | 'flooz' | 'manual' | 'paystack'
  provider_transaction_id?: string
  provider_reference?: string
  status: 'pending' | 'processing' | 'success' | 'failed' | 'refunded'
  failure_reason?: string
  paid_at?: string
  refunded_at?: string
  metadata?: Record<string, unknown>
  created_at: string
  updated_at: string
}

export interface Waitlist {
  id: string
  email: string
  business_name: string
  whatsapp_number?: string
  business_type?: string
  status: 'pending' | 'invited' | 'activated' | 'declined'
  invited_at?: string
  activated_at?: string
  created_at: string
}

export interface Campaign {
  id: string
  business_id: string
  name: string
  message_content: string
  message_type: 'text' | 'template' | 'image'
  template_name?: string
  media_url?: string
  target_segment: 'all' | 'new' | 'warm' | 'hot' | 'inactive'
  target_tags: string[]
  status: 'draft' | 'scheduled' | 'sending' | 'sent' | 'failed'
  scheduled_at?: string
  sent_at?: string
  completed_at?: string
  total_recipients: number
  sent_count: number
  delivered_count: number
  read_count: number
  failed_count: number
  created_at: string
  updated_at: string
}

export interface CampaignRecipient {
  id: string
  campaign_id: string
  contact_id: string
  phone: string
  external_message_id?: string
  whatsapp_message_id?: string
  status: 'pending' | 'sent' | 'delivered' | 'read' | 'failed'
  error_message?: string
  sent_at?: string
  delivered_at?: string
  read_at?: string
}

// Plan features definitions
export const PLAN_FEATURES = {
  free: {
    maxContacts: 50,
    maxMessages: 100,
    maxTeamMembers: 1,
    features: ['whatsapp', 'basic_crm', 'basic_analytics'],
  },
  start: {
    maxContacts: 200,
    maxMessages: 1000,
    maxTeamMembers: 2,
    features: ['whatsapp', 'facebook', 'advanced_crm', 'analytics', 'templates'],
  },
  growth: {
    maxContacts: null, // unlimited
    maxMessages: null,
    maxTeamMembers: 5,
    features: [
      'whatsapp',
      'facebook',
      'tiktok',
      'advanced_crm',
      'analytics',
      'templates',
      'automations',
      'ai_insights',
    ],
  },
}

// Plan pricing in FCFA
export const PLAN_PRICING = {
  free: 0,
  start: 10000, // 10,000 FCFA/month
  growth: 25000, // 25,000 FCFA/month
}
