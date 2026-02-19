/**
 * TypeScript types for scheduling and bulk sending features
 */

// ============================================================
// AI Scheduling Types
// ============================================================

export interface SchedulingRecommendation {
    bestHour: number // 0-23
    bestDay: number // 0-6 (Sunday = 0)
    confidence: number // 0.0 - 1.0
    reason: string
    alternativeTimes: AlternativeTime[]
    dataMaturity: 'insufficient' | 'growing' | 'mature'
}

export interface AlternativeTime {
    hour: number
    day: number
    score: number
}

export interface BusinessSchedulingInsights {
    id: string
    business_id: string
    best_times: BestTimes
    ai_recommendation: string | null
    confidence_score: number
    total_messages_analyzed: number
    total_responses_analyzed: number
    hourly_response_rates: Record<string, number>
    last_calculated: string
    created_at: string
}

export interface BestTimes {
    overall: {
        best_hour: number
        best_day: number
        response_rate: number
    }
    weekday: {
        best_hour: number
        response_rate: number
    }
    weekend: {
        best_hour: number
        response_rate: number
    }
}

export interface ResponsePattern {
    id: string
    business_id: string
    contact_id: string | null
    hour_of_day: number
    day_of_week: number
    messages_sent: number
    messages_responded: number
    total_response_time_seconds: number
    last_updated: string
}

// ============================================================
// Bulk Sending Types
// ============================================================

export interface CampaignSendJob {
    id: string
    campaign_id: string
    business_id: string
    status: JobStatus
    total_recipients: number
    sent_count: number
    delivered_count: number
    read_count: number
    failed_count: number
    started_at: string | null
    completed_at: string | null
    estimated_completion_at: string | null
    errors: JobError[]
    messages_per_second: number
    created_at: string
    updated_at: string
}

export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled'

export interface JobError {
    contact_id: string
    error: string
    timestamp: string
}

export interface CampaignMessage {
    id: string
    job_id: string
    contact_id: string
    campaign_id: string
    external_message_id: string | null
    message_content: string | null
    status: MessageStatus
    error_message: string | null
    error_code: string | null
    sent_at: string | null
    delivered_at: string | null
    read_at: string | null
    failed_at: string | null
    created_at: string
}

export type MessageStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'failed'

export interface JobProgress {
    status: JobStatus
    total: number
    sent: number
    delivered: number
    failed: number
    startedAt?: string
    completedAt?: string
    errors: JobError[]
}

// ============================================================
// WhatsApp Templates Types
// ============================================================

export interface WhatsAppTemplate {
    id: string
    business_id: string
    template_name: string
    category: TemplateCategory
    language: string
    header_type: HeaderType | null
    header_text: string | null
    body: string
    footer: string | null
    variables: TemplateVariable[]
    buttons: TemplateButton[]
    meta_template_id: string | null
    meta_status: MetaApprovalStatus
    rejection_reason: string | null
    quality_score: QualityScore | null
    times_used: number
    last_used_at: string | null
    is_active: boolean
    is_default: boolean
    created_at: string
    updated_at: string
}

export type TemplateCategory = 'MARKETING' | 'UTILITY' | 'AUTHENTICATION'
export type HeaderType = 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'NONE'
export type MetaApprovalStatus = 'pending' | 'approved' | 'rejected' | 'pending_deletion'
export type QualityScore = 'UNKNOWN' | 'LOW' | 'MEDIUM' | 'HIGH'

export interface TemplateVariable {
    position: number
    name: string
    example?: string
}

export interface TemplateButton {
    type: 'QUICK_REPLY' | 'URL' | 'CALL'
    text: string
    url?: string
    phone_number?: string
}

export interface DefaultTemplate {
    id: string
    template_name: string
    category: TemplateCategory
    language: string
    header_type: HeaderType | null
    header_text: string | null
    body: string
    footer: string | null
    variables: TemplateVariable[]
    buttons: TemplateButton[]
    is_togo_optimized: boolean
    description: string | null
    created_at: string
}

// ============================================================
// Product Catalog Types
// ============================================================

export interface Product {
    id: string
    business_id: string
    name: string
    sku: string | null
    description: string | null
    price_xof: number
    currency: string
    category: string | null
    images: ProductImage[]
    video_url: string | null
    whatsapp_product_id: string | null
    whatsapp_catalog_id: string | null
    is_synced_to_whatsapp: boolean
    last_synced_at: string | null
    sync_status: SyncStatus
    sync_error: string | null
    is_active: boolean
    is_available: boolean
    stock_quantity: number | null
    low_stock_threshold: number
    metadata: Record<string, any>
    created_at: string
    updated_at: string
}

export type SyncStatus = 'pending' | 'synced' | 'failed'

export interface ProductImage {
    url: string
    alt: string
    is_primary: boolean
    order: number
}

// ============================================================
// API Response Types
// ============================================================

export interface SchedulingResponse {
    success: boolean
    recommendation?: SchedulingRecommendation
    error?: string
}

export interface SmartScheduleResponse {
    success: boolean
    campaignId: string
    scheduledAt: string
    formattedTime: string
    recommendation: {
        bestHour: number
        bestDay: number
        confidence: number
        reason: string
        dataMaturity: 'insufficient' | 'growing' | 'mature'
    } | null
    error?: string
}

export interface BulkSendResponse {
    success: boolean
    jobId?: string
    totalRecipients?: number
    message?: string
    error?: string
}

export interface JobProgressResponse {
    success: boolean
    jobId?: string
    progress?: JobProgress
    error?: string
}