# Phase 1: WhatsApp Marketing Avancé - Implementation Plan

## Executive Summary

This plan details the implementation of advanced WhatsApp marketing features for Visibiz AI, with **AI-powered scheduling** as the top priority. The goal is to transform WhatsApp into a powerful marketing channel for Togolese SMEs.

---

## 1. Current State Analysis

### Already Implemented
| Feature | Status | Location |
|---------|--------|----------|
| WhatsApp webhook | `complete` | [`app/api/webhooks/whatsapp/route.ts`](app/api/webhooks/whatsapp/route.ts) |
| Message sending | `complete` | [`app/lib/whatsapp.ts`](app/lib/whatsapp.ts) |
| Campaign CRUD | `complete` | [`app/lib/campaigns.ts`](app/lib/campaigns.ts) |
| AI integration (Gemini) | `complete` | [`app/lib/ai.ts`](app/lib/ai.ts) |
| Scheduled campaigns | `partial` | [`app/api/cron/scheduled-campaigns/route.ts`](app/api/cron/scheduled-campaigns/route.ts) |
| Contact segmentation | `complete` | [`app/types/contacts.ts`](app/types/contacts.ts) |

### Missing Features for Phase 1
- AI-powered optimal send time calculation
- Bulk sending with progress tracking
- WhatsApp templates library
- WhatsApp Catalog sync
- Response pattern analytics

---

## 2. Feature Specifications

### 2.1 AI-Powered Scheduling (Priority)

#### Concept
The AI analyzes historical message response patterns to determine the optimal time to send messages to each contact or segment.

#### Algorithm Design

```mermaid
flowchart TD
    A[Collect Response Data] --> B[Aggregate by Hour]
    B --> C[Calculate Response Rate per Hour]
    C --> D[Weight by Recency]
    D --> E[Generate Heatmap]
    E --> F{Has Enough Data?}
    F -->|Yes| G[AI Prediction Model]
    F -->|No| H[Use Default Togo Business Hours]
    G --> I[Best Time Recommendation]
    H --> I
    I --> J[Schedule Campaign]
```

#### Data Required
- Message sent timestamps
- Message read timestamps
- Response timestamps
- Contact engagement history

#### Database Schema Additions

```sql
-- Add to existing schema

-- Response patterns for AI scheduling
CREATE TABLE IF NOT EXISTS response_patterns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
    contact_id UUID REFERENCES contacts(id) ON DELETE CASCADE,
    
    -- Time analysis
    hour_of_day INT CHECK (hour_of_day >= 0 AND hour_of_day <= 23),
    day_of_week INT CHECK (day_of_week >= 0 AND day_of_week <= 6),
    
    -- Response metrics
    messages_sent INT DEFAULT 0,
    messages_responded INT DEFAULT 0,
    avg_response_time_minutes INT,
    
    -- Timestamps
    last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(business_id, contact_id, hour_of_day, day_of_week)
);

-- Aggregate business-level patterns
CREATE TABLE IF NOT EXISTS business_scheduling_insights (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE UNIQUE,
    
    -- Best times JSON
    best_times JSONB DEFAULT '{}', -- {"weekday": {"best_hour": 9, "response_rate": 0.45}, ...}
    
    -- AI recommendations
    ai_recommendation TEXT,
    
    -- Confidence score
    confidence_score DECIMAL(3,2) DEFAULT 0.0,
    
    -- Data maturity
    total_messages_analyzed INT DEFAULT 0,
    
    last_calculated TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for fast lookups
CREATE INDEX idx_response_patterns_business ON response_patterns(business_id);
CREATE INDEX idx_response_patterns_contact ON response_patterns(contact_id);
```

#### API Endpoints

```
GET  /api/scheduling/best-times/:businessId
     - Returns optimal send times for a business
     
POST /api/scheduling/analyze
     - Triggers AI analysis of response patterns
     
POST /api/campaigns/:id/schedule-smart
     - Schedules campaign using AI-recommended time
```

#### AI Service Enhancement

```typescript
// New function in app/lib/ai.ts

export interface SchedulingRecommendation {
  bestHour: number        // 0-23
  bestDay: number         // 0-6 (Sunday = 0)
  confidence: number      // 0.0 - 1.0
  reason: string          // Human-readable explanation
  alternativeTimes: Array<{
    hour: number
    day: number
    score: number
  }>
}

export async function calculateBestSendTime(
  businessId: string,
  segment?: string
): Promise<SchedulingRecommendation>
```

---

### 2.2 Bulk Sending with Progress Tracking

#### Concept
Send campaigns to large contact lists with real-time progress updates and failure handling.

#### Architecture

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant API
    participant Queue
    participant WhatsApp
    participant Database
    
    User->>Frontend: Click Send Campaign
    Frontend->>API: POST /campaigns/:id/send
    API->>Database: Get Target Contacts
    API->>Queue: Create Send Jobs
    API->>Frontend: Return Job ID
    Frontend->>API: Poll Progress via WebSocket
    loop For Each Contact
        Queue->>WhatsApp: Send Message
        WhatsApp->>Queue: Delivery Status
        Queue->>Database: Update Status
        Queue->>Frontend: Push Progress
    end
    Frontend->>User: Show Complete
```

#### Database Schema

```sql
-- Campaign send jobs
CREATE TABLE IF NOT EXISTS campaign_send_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID REFERENCES campaigns(id) ON DELETE CASCADE NOT NULL,
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
    
    -- Job status
    status TEXT DEFAULT 'pending', -- pending, processing, completed, failed
    total_recipients INT DEFAULT 0,
    sent_count INT DEFAULT 0,
    delivered_count INT DEFAULT 0,
    failed_count INT DEFAULT 0,
    
    -- Timing
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    
    -- Error tracking
    errors JSONB DEFAULT '[]',
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Individual message tracking
CREATE TABLE IF NOT EXISTS campaign_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID REFERENCES campaign_send_jobs(id) ON DELETE CASCADE NOT NULL,
    contact_id UUID REFERENCES contacts(id) ON DELETE CASCADE NOT NULL,
    
    -- Message details
    external_message_id TEXT,
    status TEXT DEFAULT 'pending', -- pending, sent, delivered, read, failed
    error_message TEXT,
    
    -- Timestamps
    sent_at TIMESTAMP WITH TIME ZONE,
    delivered_at TIMESTAMP WITH TIME ZONE,
    read_at TIMESTAMP WITH TIME ZONE,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_campaign_send_jobs_campaign ON campaign_send_jobs(campaign_id);
CREATE INDEX idx_campaign_messages_job ON campaign_messages(job_id);
CREATE INDEX idx_campaign_messages_status ON campaign_messages(status);
```

#### Real-time Updates

Using Supabase Realtime for progress tracking:

```typescript
// Frontend subscription
const channel = supabase
  .channel(`campaign-progress:${jobId}`)
  .on('postgres_changes', {
    event: 'UPDATE',
    schema: 'public',
    table: 'campaign_send_jobs',
    filter: `id=eq.${jobId}`
  }, (payload) => {
    const { sent_count, total_recipients } = payload.new
    const progress = (sent_count / total_recipients) * 100
    setProgress(progress)
  })
  .subscribe()
```

---

### 2.3 WhatsApp Templates Library

#### Concept
Pre-approved message templates for common marketing scenarios, compliant with Meta's policies.

#### Template Categories

| Category | Templates | Use Case |
|----------|-----------|----------|
| **Promotional** | 5 templates | Sales, discounts, flash offers |
| **Follow-up** | 3 templates | Cart abandonment, re-engagement |
| **Welcome** | 2 templates | New contact onboarding |
| **Transactional** | 3 templates | Order confirmations, delivery updates |
| **Seasonal** | 4 templates | Holidays, special events |

#### Database Schema

```sql
-- WhatsApp templates
CREATE TABLE IF NOT EXISTS whatsapp_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
    
    -- Template identification
    template_name TEXT NOT NULL,
    category TEXT NOT NULL, -- MARKETING, UTILITY, AUTHENTICATION
    
    -- Content
    language TEXT DEFAULT 'fr', -- fr, en, ee (Ewe), kabye
    header TEXT,
    body TEXT NOT NULL,
    footer TEXT,
    
    -- Variables
    variables JSONB DEFAULT '[]', -- [{"name": "customer_name", "position": 1}]
    
    -- Buttons
    buttons JSONB DEFAULT '[]',
    
    -- Meta approval status
    meta_template_id TEXT,
    meta_status TEXT DEFAULT 'pending', -- pending, approved, rejected
    rejection_reason TEXT,
    
    -- Usage tracking
    times_used INT DEFAULT 0,
    last_used_at TIMESTAMP WITH TIME ZONE,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(business_id, template_name, language)
);

-- Pre-built templates for new businesses
CREATE TABLE IF NOT EXISTS default_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    template_name TEXT NOT NULL,
    category TEXT NOT NULL,
    language TEXT DEFAULT 'fr',
    header TEXT,
    body TEXT NOT NULL,
    footer TEXT,
    variables JSONB DEFAULT '[]',
    buttons JSONB DEFAULT '[]',
    
    -- For Togolese market
    is_togo_optimized BOOLEAN DEFAULT false,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

#### Default Templates for Togo

```sql
-- Insert default templates
INSERT INTO default_templates (template_name, category, body, language, is_togo_optimized) VALUES
('promo_flash', 'MARKETING', 'Flash {{1}}! {{2}} à {{3}} FCFA au lieu de {{4}} FCFA. Offre valable jusquau {{5}}. Répondez OUI pour commander.', 'fr', true),
('relance_24h', 'MARKETING', 'Bonjour {{1}}, vous avez consulté nos {{2}} récemment. Souhaitez-vous plus dinformations?', 'fr', true),
('bienvenue', 'MARKETING', 'Bienvenue chez {{1}}! Merci de votre intérêt. Nous sommes là pour vous aider. Répondez à ce message pour toute question.', 'fr', true),
('merci_achat', 'UTILITY', 'Merci {{1}} pour votre commande! Votre {{2}} est en préparation. Vous serez notifié lors de lexpédition.', 'fr', true),
('nouveau_produit', 'MARKETING', 'Nouveauté! {{1}} est arrivé. {{2}} Découvrez-le maintenant: {{3}}', 'fr', true);
```

---

### 2.4 WhatsApp Catalog Sync

#### Concept
Sync product catalog to WhatsApp Business catalog for seamless product showcasing.

#### Database Schema

```sql
-- Products table (extend existing)
CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
    
    -- Product details
    name TEXT NOT NULL,
    sku TEXT,
    description TEXT,
    price_xof INT NOT NULL,
    currency TEXT DEFAULT 'XOF',
    category TEXT,
    
    -- Media
    images JSONB DEFAULT '[]', -- [{url, alt, is_primary}]
    video_url TEXT,
    
    -- WhatsApp catalog
    whatsapp_product_id TEXT,
    whatsapp_catalog_id TEXT,
    is_synced_to_whatsapp BOOLEAN DEFAULT false,
    last_synced_at TIMESTAMP WITH TIME ZONE,
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    stock_quantity INT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_products_business ON products(business_id);
CREATE INDEX idx_products_whatsapp ON products(whatsapp_product_id);
```

#### API Endpoints

```
GET  /api/products
POST /api/products
PUT  /api/products/:id
DELETE /api/products/:id

POST /api/whatsapp/catalog/sync
GET  /api/whatsapp/catalog/status
```

---

## 3. Implementation Roadmap

### Sprint 1: AI Scheduling Foundation

```mermaid
gantt
    title Sprint 1 - AI Scheduling
    dateFormat  YYYY-MM-DD
    section Database
    Create response_patterns table    :a1, 2026-02-18, 1d
    Create business_scheduling_insights :a2, after a1, 1d
    section Backend
    Create response pattern collector :b1, 2026-02-18, 2d
    Implement AI scheduling algorithm :b2, after b1, 2d
    Create scheduling API endpoints   :b3, after b2, 1d
    section Frontend
    Add scheduling UI to campaign form :c1, after b3, 2d
    Integrate progress indicators     :c2, after c1, 1d
```

#### Tasks

1. **Database Migration**
   - Create migration file `004_scheduling_patterns.sql`
   - Add RLS policies for new tables
   - Test migration on development database

2. **Response Pattern Collector**
   - Create service to analyze incoming messages
   - Update webhook handler to collect patterns
   - Implement background aggregation job

3. **AI Scheduling Algorithm**
   - Implement `calculateBestSendTime()` in [`app/lib/ai.ts`](app/lib/ai.ts)
   - Create fallback for businesses without data
   - Add confidence scoring

4. **API Endpoints**
   - `GET /api/scheduling/best-times/:businessId`
   - `POST /api/campaigns/:id/schedule-smart`

5. **Frontend Integration**
   - Add "Smart Schedule" button to campaign form
   - Display AI recommendation with explanation
   - Show confidence indicator

---

### Sprint 2: Bulk Sending & Progress

#### Tasks

1. **Job Queue System**
   - Create `campaign_send_jobs` and `campaign_messages` tables
   - Implement job processor with rate limiting
   - Add retry logic for failed messages

2. **Real-time Progress**
   - Set up Supabase Realtime channel
   - Create progress bar component
   - Add live status updates

3. **Error Handling**
   - Track failed messages
   - Generate failure reports
   - Allow retry for failed recipients

---

### Sprint 3: Templates Library

#### Tasks

1. **Template Management**
   - Create templates CRUD API
   - Build template editor UI
   - Add variable placeholder support

2. **Meta Integration**
   - Submit templates to Meta for approval
   - Track approval status
   - Handle rejection and resubmission

3. **Default Templates**
   - Populate default templates for Togo
   - Add multi-language support (French, Ewe, Kabye)
   - Create template preview feature

---

### Sprint 4: Catalog Sync

#### Tasks

1. **Product Management**
   - Create products CRUD
   - Build product catalog UI
   - Add image upload support

2. **WhatsApp Catalog API**
   - Implement catalog sync endpoint
   - Handle product updates
   - Track sync status

---

## 4. Technical Specifications

### 4.1 AI Scheduling Algorithm

```typescript
// app/lib/scheduling.ts

interface HourlyStats {
  hour: number
  messagesSent: number
  responsesReceived: number
  avgResponseTime: number
}

export async function calculateBestSendTime(
  businessId: string,
  supabase: SupabaseClient
): Promise<SchedulingRecommendation> {
  // 1. Get response patterns for business
  const { data: patterns } = await supabase
    .from('response_patterns')
    .select('*')
    .eq('business_id', businessId)
  
  // 2. Check data maturity
  const totalMessages = patterns?.reduce(
    (sum, p) => sum + p.messages_sent, 0
  ) || 0
  
  if (totalMessages < 50) {
    // Not enough data - use Togo defaults
    return {
      bestHour: 9, // 9 AM
      bestDay: 1,  // Monday
      confidence: 0.3,
      reason: "Pas assez de données. Heure par défaut pour le Togo.",
      alternativeTimes: [
        { hour: 10, day: 1, score: 0.8 },
        { hour: 18, day: 1, score: 0.7 }, // Evening
        { hour: 9, day: 6, score: 0.6 },  // Saturday
      ]
    }
  }
  
  // 3. Aggregate by hour
  const hourlyStats: HourlyStats[] = aggregateByHour(patterns)
  
  // 4. Calculate response rates
  const scored = hourlyStats.map(stat => ({
    hour: stat.hour,
    score: stat.responsesReceived / stat.messagesSent,
    responseRate: stat.responsesReceived / stat.messagesSent,
    avgResponseTime: stat.avgResponseTime
  }))
  
  // 5. Sort by score
  scored.sort((a, b) => b.score - a.score)
  
  // 6. Get best time
  const best = scored[0]
  
  return {
    bestHour: best.hour,
    bestDay: 1, // Default to Monday for now
    confidence: Math.min(totalMessages / 500, 0.95),
    reason: `Taux de réponse de ${(best.responseRate * 100).toFixed(0)}% à ${best.hour}h`,
    alternativeTimes: scored.slice(1, 4).map(s => ({
      hour: s.hour,
      day: 1,
      score: s.score
    }))
  }
}
```

### 4.2 Rate Limiting for Bulk Sending

WhatsApp Business API has rate limits:
- Tier 1: 80 messages/second
- Tier 2: 400 messages/second
- Tier 3: 2000 messages/second

```typescript
// app/lib/rate-limiter.ts

const RATE_LIMITS = {
  tier1: { messagesPerSecond: 80, delayMs: 12.5 },
  tier2: { messagesPerSecond: 400, delayMs: 2.5 },
  tier3: { messagesPerSecond: 2000, delayMs: 0.5 },
}

export async function sendWithRateLimit(
  messages: Message[],
  tier: 'tier1' | 'tier2' | 'tier3' = 'tier1'
): Promise<SendResult[]> {
  const limit = RATE_LIMITS[tier]
  const results: SendResult[] = []
  
  for (let i = 0; i < messages.length; i++) {
    const result = await sendWhatsAppMessage(messages[i])
    results.push(result)
    
    // Delay between messages
    if (i < messages.length - 1) {
      await sleep(limit.delayMs)
    }
    
    // Update progress
    await updateProgress(i + 1, messages.length)
  }
  
  return results
}
```

### 4.3 Cron Job for Scheduled Campaigns

```typescript
// app/api/cron/scheduled-campaigns/route.ts

import { NextRequest, NextResponse } from 'next/server'
import { sendCampaign } from '@/lib/campaigns'

export async function GET(request: NextRequest) {
  // Verify cron secret
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  
  const supabase = getSupabaseAdmin()
  
  // Get campaigns scheduled for now or past
  const now = new Date()
  const { data: campaigns } = await supabase
    .from('campaigns')
    .select('id')
    .eq('status', 'scheduled')
    .lte('scheduled_at', now.toISOString())
  
  if (!campaigns?.length) {
    return NextResponse.json({ message: 'No campaigns to send' })
  }
  
  // Send each campaign
  const results = []
  for (const campaign of campaigns) {
    const result = await sendCampaign(campaign.id)
    results.push({ campaignId: campaign.id, ...result })
  }
  
  return NextResponse.json({ sent: results.length, results })
}
```

---

## 5. UI/UX Specifications

### 5.1 Smart Schedule Component

```
+-----------------------------------------------+
|  Planifier l'envoi                            |
+-----------------------------------------------+
|  [ ] Envoyer maintenant                       |
|  [x] Planifier pour plus tard                 |
|      Date: [18/02/2026]  Heure: [09:00]       |
|                                               |
|  [x] Utiliser l'IA pour optimiser l'heure     |
|      +-------------------------------------+  |
|      |  Meilleur moment suggéré:           |  |
|      |  Lundi 9h00                         |  |
|      |  Confiance: 85%                     |  |
|      |  Basé sur 342 messages analysés     |  |
|      +-------------------------------------+  |
|      [Voir autres moments]                     |
|                                               |
|  [Programmer la campagne]                     |
+-----------------------------------------------+
```

### 5.2 Progress Tracking Component

```
+-----------------------------------------------+
|  Envoi en cours...                            |
+-----------------------------------------------+
|  Progression: 75%                             |
|  [=========================-------]           |
|                                               |
|  150 envoyés sur 200 contacts                 |
|  142 délivrés | 8 en attente                  |
|                                               |
|  Dernier message envoyé à: Jean Kodjo         |
|  il y a 5 secondes                            |
+-----------------------------------------------+
```

### 5.3 Template Selector

```
+-----------------------------------------------+
|  Choisir un template                          |
+-----------------------------------------------+
|  Catégorie: [Marketing v]  Langue: [Français v]|
+-----------------------------------------------+
|  Promo Flash                                  |
|  Flash {{produit}}! {{prix}} FCFA...          |
|  [Utiliser]                                   |
+-----------------------------------------------+
|  Relance 24h                                  |
|  Bonjour {{nom}}, vous avez consulté...       |
|  [Utiliser]                                   |
+-----------------------------------------------+
|  + Créer un nouveau template                  |
+-----------------------------------------------+
```

---

## 6. Testing Strategy

### 6.1 Unit Tests

- AI scheduling algorithm with mock data
- Rate limiter calculations
- Template variable substitution
- Progress calculation

### 6.2 Integration Tests

- End-to-end campaign sending
- Webhook to pattern collection
- Real-time progress updates
- Template approval flow

### 6.3 Manual Testing Checklist

- [ ] Create campaign with smart scheduling
- [ ] Verify AI recommendation appears
- [ ] Send bulk campaign to 10+ contacts
- [ ] Watch real-time progress updates
- [ ] Verify messages delivered on WhatsApp
- [ ] Test template creation and selection
- [ ] Test catalog sync (if implemented)

---

## 7. Deployment Checklist

### Pre-deployment

- [ ] Run database migrations
- [ ] Set up Vercel Cron job for scheduled campaigns
- [ ] Configure CRON_SECRET environment variable
- [ ] Test WhatsApp API rate limits
- [ ] Verify Supabase Realtime is enabled

### Post-deployment

- [ ] Monitor first scheduled campaigns
- [ ] Check response pattern collection
- [ ] Verify AI recommendations improve over time
- [ ] Collect user feedback on scheduling feature

---

## 8. Success Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| AI scheduling adoption | 50% of campaigns | Database query |
| Response rate improvement | +20% vs manual scheduling | A/B testing |
| Bulk send success rate | >95% | Campaign logs |
| Template usage | 30% of campaigns | Template tracking |
| User satisfaction | >4.0/5.0 | In-app feedback |

---

## 9. Next Steps

1. **Immediate**: Create database migration for scheduling tables
2. **Week 1**: Implement AI scheduling algorithm
3. **Week 2**: Build frontend scheduling UI
4. **Week 3**: Add bulk sending with progress
5. **Week 4**: Templates library integration

---

*Plan created for Visibiz AI - The African HubSpot*
*Focus: WhatsApp Marketing with AI-Powered Scheduling*