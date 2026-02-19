# Visibiz AI - Technical Architecture & Implementation Plan

## Executive Summary

Visibiz AI is a SaaS platform designed for Togolese SMEs to manage their social commerce across WhatsApp, Facebook, and TikTok. The platform provides AI-powered insights, CRM capabilities, and automation features to help businesses convert social media interactions into sales.

---

## 1. System Architecture Overview

### 1.1 High-Level Architecture

```mermaid
flowchart TB
    subgraph Client Layer
        WebApp[Web Application - React/Next.js]
        MobileApp[Mobile App - Progressive Web App]
        AdminPortal[Admin Portal]
    end

    subgraph API Gateway
        Gateway[Kong/AWS API Gateway]
        Auth[Authentication Service]
        RateLimit[Rate Limiting]
    end

    subgraph Core Services
        UserService[User Service]
        BusinessService[Business Service]
        SocialService[Social Media Service]
        CRMService[CRM Service]
        AnalyticsService[Analytics Service]
        AIService[AI Insights Service]
        NotificationService[Notification Service]
    end

    subgraph External Integrations
        WhatsAppAPI[WhatsApp Business API]
        FacebookAPI[Facebook Graph API]
        TikTokAPI[TikTok Business API]
        GoogleSheets[Google Sheets API]
    end

    subgraph Data Layer
        PostgreSQL[(PostgreSQL - Primary DB)]
        Redis[(Redis - Cache & Queues)]
        MongoDB[(MongoDB - Social Content)]
        S3[Object Storage - Media Files]
    end

    subgraph AI/ML Pipeline
        MLModel[ML Models - Python/FastAPI]
        NLP[NLP Engine]
        RecommendationEngine[Recommendation Engine]
    end

    WebApp --> Gateway
    MobileApp --> Gateway
    AdminPortal --> Gateway
    
    Gateway --> Auth
    Gateway --> RateLimit
    Gateway --> UserService
    Gateway --> BusinessService
    Gateway --> SocialService
    Gateway --> CRMService
    Gateway --> AnalyticsService
    Gateway --> AIService
    
    SocialService --> WhatsAppAPI
    SocialService --> FacebookAPI
    SocialService --> TikTokAPI
    BusinessService --> GoogleSheets
    
    UserService --> PostgreSQL
    BusinessService --> PostgreSQL
    CRMService --> PostgreSQL
    AnalyticsService --> PostgreSQL
    SocialService --> MongoDB
    
    AIService --> MLModel
    MLModel --> NLP
    MLModel --> RecommendationEngine
    
    NotificationService --> Redis
    AnalyticsService --> Redis

---

## 2. Database Schema & Data Models

### 2.1 PostgreSQL - Core Business Data

```mermaid
erDiagram
    USERS ||--o{ BUSINESSES : owns
    BUSINESSES ||--o{ SOCIAL_ACCOUNTS : has
    BUSINESSES ||--o{ PRODUCTS : sells
    BUSINESSES ||--o{ TEAM_MEMBERS : employs
    BUSINESSES ||--o{ SUBSCRIPTIONS : subscribes
    
    SOCIAL_ACCOUNTS ||--o{ MESSAGES : receives
    SOCIAL_ACCOUNTS ||--o{ POSTS : publishes
    SOCIAL_ACCOUNTS ||--o{ ANALYTICS : tracks
    
    CONTACTS ||--o{ MESSAGES : sends
    CONTACTS ||--o{ INTERACTIONS : has
    CONTACTS ||--o{ LEAD_SCORES : scored
    
    POSTS ||--o{ ENGAGEMENTS : generates
    POSTS ||--o{ ANALYTICS : has

    USERS {
        uuid id PK
        string email UK
        string password_hash
        string full_name
        string phone
        string role
        timestamp created_at
        timestamp updated_at
        boolean is_active
    }

    BUSINESSES {
        uuid id PK
        uuid owner_id FK
        string name
        string slug UK
        string industry
        string city
        string country
        string timezone
        jsonb settings
        timestamp created_at
        timestamp updated_at
    }

    SOCIAL_ACCOUNTS {
        uuid id PK
        uuid business_id FK
        string platform
        string account_id
        string account_name
        string access_token_encrypted
        string refresh_token_encrypted
        jsonb metadata
        timestamp token_expires_at
        boolean is_active
        timestamp connected_at
    }

    CONTACTS {
        uuid id PK
        uuid business_id FK
        string external_id
        string platform
        string name
        string phone
        string email
        string profile_url
        string avatar_url
        jsonb custom_fields
        string segment
        timestamp first_contact_at
        timestamp last_contact_at
        timestamp created_at
    }

    MESSAGES {
        uuid id PK
        uuid business_id FK
        uuid contact_id FK
        uuid social_account_id FK
        string platform
        string direction
        string message_type
        text content
        jsonb media
        jsonb metadata
        string status
        timestamp sent_at
        timestamp delivered_at
        timestamp read_at
    }

    PRODUCTS {
        uuid id PK
        uuid business_id FK
        string name
        string sku
        text description
        decimal price_xof
        string currency
        string category
        jsonb images
        boolean is_active
        timestamp created_at
    }

    POSTS {
        uuid id PK
        uuid business_id FK
        uuid social_account_id FK
        string platform
        string post_type
        text content
        jsonb media
        jsonb hashtags
        jsonb mentions
        string status
        timestamp scheduled_at
        timestamp published_at
        string external_post_id
    }

    ENGAGEMENTS {
        uuid id PK
        uuid post_id FK
        string engagement_type
        string platform_user_id
        text content
        timestamp engaged_at
    }

    LEAD_SCORES {
        uuid id PK
        uuid contact_id FK
        uuid business_id FK
        integer score
        string intent_level
        jsonb scoring_factors
        timestamp last_calculated_at
    }

    SUBSCRIPTIONS {
        uuid id PK
        uuid business_id FK
        string plan_type
        string status
        integer max_channels
        integer max_team_members
        jsonb features
        decimal monthly_price_xof
        timestamp current_period_start
        timestamp current_period_end
        timestamp created_at
    }

    ANALYTICS {
        uuid id PK
        uuid business_id FK
        date metric_date
        string platform
        string metric_type
        integer value
        jsonb dimensions
        timestamp created_at
    }
```

### 2.2 MongoDB - Social Content & Interactions

```javascript
// social_interactions collection
{
  _id: ObjectId,
  business_id: UUID,
  platform: String, // whatsapp, facebook, tiktok
  interaction_type: String, // message, comment, reaction, share
  external_id: String,
  user: {
    platform_user_id: String,
    name: String,
    profile_url: String
  },
  content: {
    text: String,
    media: [{
      type: String, // image, video, audio
      url: String,
      thumbnail_url: String
    }],
    hashtags: [String],
    mentions: [String]
  },
  sentiment: {
    score: Number, // -1 to 1
    label: String, // positive, negative, neutral
    confidence: Number
  },
  intent: {
    category: String, // inquiry, complaint, purchase, feedback
    confidence: Number,
    entities: [{
      type: String, // product, price, location
      value: String
    }]
  },
  context: {
    post_id: String,
    conversation_id: String,
    parent_interaction_id: String
  },
  processed_at: ISODate,
  created_at: ISODate
}

// content_analytics collection
{
  _id: ObjectId,
  business_id: UUID,
  post_id: UUID,
  platform: String,
  content_type: String,
  metrics: {
    views: Number,
    likes: Number,
    comments: Number,
    shares: Number,
    saves: Number,
    click_throughs: Number,
    conversions: Number
  },
  engagement_rate: Number,
  performance_score: Number,
  best_performing_hour: Number,
  audience_demographics: {
    age_groups: Object,
    locations: Object,
    genders: Object
  },
  date: ISODate,
  created_at: ISODate
}
```

### 2.3 Redis - Caching & Real-time Data

```
# Session Management
session:{session_id} -> JSON user session data (TTL: 24h)

# Rate Limiting
ratelimit:{user_id}:{endpoint} -> counter (TTL: varies)

# Real-time Metrics Cache
metrics:{business_id}:daily -> JSON aggregated daily metrics (TTL: 1h)
metrics:{business_id}:realtime -> JSON real-time dashboard data (TTL: 5min)

# Message Queue
queue:messages:incoming -> List of incoming messages to process
queue:messages:outgoing -> List of messages to send
queue:notifications -> List of notifications to send

# AI Insights Cache
insights:{business_id}:daily -> JSON daily AI insights (TTL: 6h)
recommendations:{business_id} -> JSON action recommendations (TTL: 1h)

# Social Token Cache
tokens:{social_account_id} -> JSON token data (TTL: token_lifetime)
```

---

## 3. API Architecture

### 3.1 RESTful API Endpoints

#### Authentication & Users
```
POST   /api/v1/auth/register          # Register new user
POST   /api/v1/auth/login             # Login user
POST   /api/v1/auth/logout            # Logout user
POST   /api/v1/auth/refresh           # Refresh access token
POST   /api/v1/auth/forgot-password   # Request password reset
POST   /api/v1/auth/reset-password    # Reset password

GET    /api/v1/users/me               # Get current user
PUT    /api/v1/users/me               # Update current user
DELETE /api/v1/users/me               # Delete account
```

#### Business Management
```
GET    /api/v1/businesses                    # List user businesses
POST   /api/v1/businesses                    # Create business
GET    /api/v1/businesses/:id                # Get business details
PUT    /api/v1/businesses/:id                # Update business
DELETE /api/v1/businesses/:id                # Delete business

GET    /api/v1/businesses/:id/team           # List team members
POST   /api/v1/businesses/:id/team           # Invite team member
PUT    /api/v1/businesses/:id/team/:memberId # Update member role
DELETE /api/v1/businesses/:id/team/:memberId # Remove team member
```

#### Social Account Connections
```
GET    /api/v1/businesses/:id/social-accounts           # List connected accounts
POST   /api/v1/businesses/:id/social-accounts/connect   # Initiate connection
GET    /api/v1/social-accounts/:id/callback             # OAuth callback
DELETE /api/v1/social-accounts/:id                      # Disconnect account
POST   /api/v1/social-accounts/:id/sync                 # Trigger manual sync
```

#### CRM & Contacts
```
GET    /api/v1/businesses/:id/contacts          # List contacts with filters
POST   /api/v1/businesses/:id/contacts          # Create contact manually
GET    /api/v1/contacts/:id                     # Get contact details
PUT    /api/v1/contacts/:id                     # Update contact
DELETE /api/v1/contacts/:id                     # Delete contact

GET    /api/v1/contacts/:id/messages           # Get contact message history
GET    /api/v1/contacts/:id/timeline           # Get contact interaction timeline
PUT    /api/v1/contacts/:id/segment            # Update contact segment
GET    /api/v1/businesses/:id/contacts/segments # List all segments
```

#### Messages & Conversations
```
GET    /api/v1/businesses/:id/conversations              # List conversations
GET    /api/v1/conversations/:id                         # Get conversation
GET    /api/v1/conversations/:id/messages                # Get messages
POST   /api/v1/conversations/:id/messages                # Send message
POST   /api/v1/conversations/:id/read                    # Mark as read

POST   /api/v1/businesses/:id/messages/bulk              # Bulk message
GET    /api/v1/businesses/:id/messages/templates         # List message templates
POST   /api/v1/businesses/:id/messages/templates         # Create template
```

#### Content & Posts
```
GET    /api/v1/businesses/:id/posts              # List posts
POST   /api/v1/businesses/:id/posts              # Create post
GET    /api/v1/posts/:id                         # Get post details
PUT    /api/v1/posts/:id                         # Update post
DELETE /api/v1/posts/:id                         # Delete post

POST   /api/v1/posts/:id/schedule                # Schedule post
POST   /api/v1/posts/:id/publish                 # Publish immediately
GET    /api/v1/posts/:id/analytics               # Get post analytics
```

#### Calendar & Scheduling
```
GET    /api/v1/businesses/:id/calendar           # Get calendar events
POST   /api/v1/businesses/:id/calendar/events    # Create event
PUT    /api/v1/calendar/events/:id               # Update event
DELETE /api/v1/calendar/events/:id               # Delete event

GET    /api/v1/businesses/:id/schedule/suggestions # AI schedule suggestions
```

#### Analytics & Reports
```
GET    /api/v1/businesses/:id/analytics/overview       # Dashboard overview
GET    /api/v1/businesses/:id/analytics/channels       # Channel comparison
GET    /api/v1/businesses/:id/analytics/content        # Content performance
GET    /api/v1/businesses/:id/analytics/contacts       # Contact analytics
GET    /api/v1/businesses/:id/analytics/funnel         # Conversion funnel

GET    /api/v1/businesses/:id/reports                  # List reports
POST   /api/v1/businesses/:id/reports/generate         # Generate report
GET    /api/v1/reports/:id/download                    # Download report
```

#### AI Insights
```
GET    /api/v1/businesses/:id/insights/recommendations  # Get AI recommendations
GET    /api/v1/businesses/:id/insights/best-times       # Optimal posting times
GET    /api/v1/businesses/:id/insights/leads            # Lead scoring insights
GET    /api/v1/businesses/:id/insights/products         # Product performance
GET    /api/v1/businesses/:id/insights/trends           # Trending topics
POST   /api/v1/businesses/:id/insights/refresh          # Refresh insights
```

#### Automation
```
GET    /api/v1/businesses/:id/automations              # List automations
POST   /api/v1/businesses/:id/automations              # Create automation
PUT    /api/v1/automations/:id                         # Update automation
DELETE /api/v1/automations/:id                         # Delete automation
PUT    /api/v1/automations/:id/toggle                  # Enable/disable

GET    /api/v1/automations/:id/logs                    # Get automation logs
```

### 3.2 WebSocket Events

```javascript
// Connection
ws://api.visibiz.ai/ws?token={access_token}

// Events
{
  // Incoming messages
  event: 'message.received',
  data: { business_id, contact_id, message }
}

{
  // Message status updates
  event: 'message.status',
  data: { message_id, status, timestamp }
}

{
  // New engagement on post
  event: 'engagement.new',
  data: { post_id, engagement_type, user }
}

{
  // AI insight notification
  event: 'insight.new',
  data: { business_id, insight_type, recommendation }
}

{
  // Real-time metrics update
  event: 'metrics.update',
  data: { business_id, metrics }
}
```

---

## 4. AI/ML Components

### 4.1 AI Service Architecture

```mermaid
flowchart LR
    subgraph Data Ingestion
        Messages[Messages Data]
        Engagements[Engagement Data]
        Contacts[Contact Data]
        Posts[Post Data]
    end

    subgraph Feature Engineering
        NLP[NLP Processing]
        TimeFeatures[Time Features]
        UserFeatures[User Features]
        ContentFeatures[Content Features]
    end

    subgraph ML Models
        SentimentModel[Sentiment Analysis]
        IntentModel[Intent Classification]
        LeadScoringModel[Lead Scoring]
        RecommendationModel[Recommendation Engine]
        OptimalTimeModel[Optimal Posting Time]
    end

    subgraph Outputs
        Insights[AI Insights]
        Automations[Smart Automations]
        Recommendations[Action Recommendations]
    end

    Messages --> NLP
    Engagements --> TimeFeatures
    Contacts --> UserFeatures
    Posts --> ContentFeatures

    NLP --> SentimentModel
    NLP --> IntentModel
    TimeFeatures --> OptimalTimeModel
    UserFeatures --> LeadScoringModel
    ContentFeatures --> RecommendationModel

    SentimentModel --> Insights
    IntentModel --> Automations
    LeadScoringModel --> Recommendations
    RecommendationModel --> Recommendations
    OptimalTimeModel --> Recommendations
```

### 4.2 ML Model Specifications

#### 4.2.1 Sentiment Analysis Model
- **Purpose**: Analyze message sentiment for lead scoring and priority routing
- **Technology**: Fine-tuned BERT multilingual model (supports French)
- **Input**: Message text content
- **Output**: Sentiment score (-1 to 1), confidence, label
- **Training Data**: French social media messages, African French dialects

#### 4.2.2 Intent Classification Model
- **Purpose**: Classify customer messages by intent
- **Technology**: Fine-tuned XLM-RoBERTa
- **Intents**:
  - `product_inquiry` - Questions about products
  - `price_inquiry` - Price questions
  - `purchase_intent` - Ready to buy signals
  - `complaint` - Issues or complaints
  - `feedback` - General feedback
  - `greeting` - Greetings
  - `other` - Uncategorized
- **Output**: Intent category, confidence score, extracted entities

#### 4.2.3 Lead Scoring Model
- **Purpose**: Score contacts by purchase likelihood
- **Technology**: Gradient Boosting (XGBoost)
- **Features**:
  - Engagement frequency
  - Message sentiment
  - Intent signals
  - Response time
  - Platform activity
  - Product interest signals
- **Output**: Score (0-100), intent level (cold/warm/hot)

#### 4.2.4 Content Recommendation Engine
- **Purpose**: Recommend content types and topics
- **Technology**: Collaborative filtering + Content-based
- **Inputs**:
  - Historical post performance
  - Industry trends
  - Competitor analysis
  - Audience preferences
- **Output**: Recommended content types, topics, hashtags

#### 4.2.5 Optimal Posting Time Model
- **Purpose**: Predict best times to post per platform
- **Technology**: Time series analysis + ML
- **Features**:
  - Historical engagement by hour
  - Day of week patterns
  - Platform-specific patterns
  - Audience location (Lomé, Kara, etc.)
- **Output**: Ranked time slots with expected engagement

### 4.3 AI Insights Pipeline

```python
# Pseudocode for daily insights generation
async def generate_daily_insights(business_id: str):
    # 1. Aggregate data
    messages = await get_messages(business_id, days=7)
    engagements = await get_engagements(business_id, days=7)
    contacts = await get_contacts(business_id)
    
    # 2. Run ML models
    sentiments = await sentiment_model.batch_predict(messages)
    intents = await intent_model.batch_predict(messages)
    lead_scores = await lead_scoring_model.predict(contacts)
    
    # 3. Generate insights
    insights = {
        'hot_leads': filter_by_score(lead_scores, threshold=70),
        'optimal_posting_times': await optimal_time_model.predict(business_id),
        'content_recommendations': await recommendation_engine.predict(business_id),
        'trending_topics': extract_trending(intents, engagements),
        'action_items': prioritize_actions(insights)
    }
    
    # 4. Store and notify
    await store_insights(business_id, insights)
    await notify_new_insights(business_id, insights)
```

---

## 5. Social Media Integrations

### 5.1 WhatsApp Business API Integration

```mermaid
sequenceDiagram
    participant User as Business User
    participant App as Visibiz AI
    participant WA as WhatsApp Business API
    participant Contact as Customer

    User->>App: Connect WhatsApp Business
    App->>WA: Request OAuth
    WA-->>App: Access Token
    App->>WA: Register Webhook
    WA-->>App: Webhook Confirmed

    Note over App,WA: Message Flow

    Contact->>WA: Send Message
    WA->>App: Webhook: Message Received
    App->>App: Process with AI
    App->>App: Generate Insight
    App->>User: Real-time Notification

    User->>App: Send Reply
    App->>WA: Send Message API
    WA->>Contact: Deliver Message
    WA-->>App: Delivery Status
    App->>User: Update Status
```

**Key Features:**
- Message templates management
- Broadcast messages (with opt-in management)
- Quick replies automation
- Catalog integration
- Business profile management

### 5.2 Facebook/Instagram Integration

```mermaid
sequenceDiagram
    participant User as Business User
    participant App as Visibiz AI
    participant FB as Facebook Graph API
    participant IG as Instagram Graph API

    User->>App: Connect Facebook Page
    App->>FB: OAuth Flow
    FB-->>App: Page Access Token
    App->>FB: Subscribe to Webhooks
    FB-->>App: Subscribed

    Note over App,FB: Content Management

    User->>App: Create Post
    App->>FB: Publish to Page
    App->>IG: Publish to Instagram
    FB-->>App: Post IDs

    Note over App,FB: Engagement Tracking

    FB->>App: Webhook: Comment/Reaction
    App->>App: Process Engagement
    App->>User: Notify Engagement

    User->>App: Reply to Comment
    App->>FB: Post Reply
```

**Key Features:**
- Multi-page management
- Post scheduling
- Comment management
- Messenger integration
- Insights and analytics
- Instagram Shopping integration

### 5.3 TikTok Business Integration

```mermaid
sequenceDiagram
    participant User as Business User
    participant App as Visibiz AI
    participant TT as TikTok Business API

    User->>App: Connect TikTok Business
    App->>TT: OAuth Flow
    TT-->>App: Access Token
    App->>TT: Register Webhooks

    Note over App,TT: Content Management

    User->>App: Upload Video
    App->>TT: Upload Video
    TT-->>App: Video ID

    User->>App: Schedule Post
    App->>TT: Schedule Content
    TT-->>App: Scheduled

    Note over App,TT: Analytics

    App->>TT: Fetch Analytics
    TT-->>App: Video Metrics
    App->>App: Process with AI
    App->>User: Insights Dashboard
```

**Key Features:**
- Video upload and scheduling
- TikTok Pixel integration
- Hashtag analytics
- Trending sounds discovery
- Audience insights

---

## 6. Security & Compliance

### 6.1 Authentication & Authorization

```mermaid
flowchart TB
    subgraph Authentication
        Login[User Login]
        MFA[Multi-Factor Auth]
        JWT[JWT Token Generation]
        Refresh[Refresh Token Flow]
    end

    subgraph Authorization
        RBAC[Role-Based Access Control]
        Resource[Resource-Level Permissions]
        API[API Rate Limiting]
    end

    subgraph Data Protection
        Encrypt[Encryption at Rest]
        Transit[Encryption in Transit]
        PII[PII Handling]
        Audit[Audit Logging]
    end

    Login --> MFA --> JWT --> Refresh
    JWT --> RBAC --> Resource --> API
    API --> Encrypt
    API --> Transit
    Resource --> PII --> Audit
```

### 6.2 Security Measures

| Layer | Measures |
|-------|----------|
| **Network** | TLS 1.3, HSTS, Certificate Pinning |
| **Application** | Input validation, SQL injection prevention, XSS protection, CSRF tokens |
| **Authentication** | JWT with short expiry, Refresh tokens, MFA support |
| **Authorization** | RBAC with granular permissions, Resource ownership checks |
| **Data** | AES-256 encryption at rest, Field-level encryption for PII |
| **API** | Rate limiting, API keys, Request signing |
| **Monitoring** | Real-time threat detection, Anomaly detection, Audit logs |

### 6.3 Data Privacy (RGPD & Local Regulations)

- **Data Minimization**: Collect only necessary data
- **Consent Management**: Explicit opt-in for marketing
- **Right to Access**: User data export functionality
- **Right to Deletion**: Account and data deletion
- **Data Portability**: Export in standard formats
- **Retention Policies**: Automatic data cleanup
- **Cross-border Transfer**: Data residency in region

### 6.4 Social Platform Compliance

| Platform | Key Requirements |
|----------|------------------|
| **WhatsApp** | 24-hour messaging window, Template approval, Opt-in required |
| **Facebook** | Platform Terms, Data processing agreement, User consent |
| **TikTok** | Content guidelines, Age restrictions, Data localization |

---

## 7. Infrastructure & Deployment

### 7.1 Cloud Architecture (AWS)

```mermaid
flowchart TB
    subgraph DNS & CDN
        Route53[Route 53 - DNS]
        CloudFront[CloudFront - CDN]
    end

    subgraph Edge
        WAF[AWS WAF]
        Shield[AWS Shield]
    end

    subgraph Compute
        ALB[Application Load Balancer]
        ECS[ECS Fargate - API Services]
        Lambda[Lambda - Background Jobs]
    end

    subgraph Containers
        ECR[ECR - Container Registry]
    end

    subgraph Data
        RDS[RDS PostgreSQL - Primary]
        RDSReplica[RDS Read Replica]
        ElastiCache[ElastiCache Redis]
        DocDB[DocumentDB - MongoDB Compatible]
        S3[S3 - Object Storage]
    end

    subgraph AI/ML
        SageMaker[SageMaker - ML Models]
        Comprehend[Comprehend - NLP]
    end

    subgraph Messaging
        SNS[SNS - Notifications]
        SQS[SQS - Message Queues]
    end

    subgraph Monitoring
        CloudWatch[CloudWatch - Monitoring]
        XRay[X-Ray - Tracing]
        Logs[CloudWatch Logs]
    end

    Route53 --> CloudFront --> WAF --> Shield --> ALB
    ALB --> ECS
    ECS --> RDS
    ECS --> RDSReplica
    ECS --> ElastiCache
    ECS --> DocDB
    ECS --> S3
    ECS --> SageMaker
    ECS --> Comprehend
    ECS --> SQS
    SQS --> Lambda
    Lambda --> SNS
    ECS --> CloudWatch
    ECS --> XRay
    ECS --> Logs
    ECR --> ECS
```

### 7.2 Infrastructure Components

| Component | Service | Configuration |
|-----------|---------|---------------|
| **DNS** | Route 53 | Health checks, Failover routing |
| **CDN** | CloudFront | Edge locations, SSL termination |
| **WAF** | AWS WAF | Rate limiting, IP blocking, SQL injection rules |
| **Load Balancer** | ALB | SSL termination, Health checks, Sticky sessions |
| **API Services** | ECS Fargate | Auto-scaling, Blue-green deployment |
| **Background Jobs** | Lambda | Event-driven, Scheduled jobs |
| **Primary Database** | RDS PostgreSQL | Multi-AZ, Automated backups, Read replicas |
| **Cache** | ElastiCache Redis | Cluster mode, Automatic failover |
| **Document Store** | DocumentDB | MongoDB compatible, Auto-scaling |
| **Object Storage** | S3 | Versioning, Lifecycle policies, Cross-region replication |
| **ML Platform** | SageMaker | Real-time endpoints, Batch transforms |
| **Message Queue** | SQS | Dead letter queues, Delay queues |
| **Notifications** | SNS | Email, SMS, Push notifications |
| **Monitoring** | CloudWatch | Alarms, Dashboards, Logs |
| **Tracing** | X-Ray | Request tracing, Service map |

### 7.3 CI/CD Pipeline

```mermaid
flowchart LR
    subgraph Source
        GitHub[GitHub Repository]
    end

    subgraph Build
        CodeBuild[CodeBuild]
        Tests[Automated Tests]
        Security[Security Scan]
    end

    subgraph Deploy
        ECRPush[Push to ECR]
        Staging[Deploy Staging]
        Prod[Deploy Production]
    end

    subgraph Monitor
        Health[Health Checks]
        Rollback[Auto Rollback]
    end

    GitHub --> CodeBuild --> Tests --> Security
    Security --> ECRPush --> Staging
    Staging --> Health --> Prod
    Prod --> Health --> Rollback
```

### 7.4 Scaling Strategy

| Metric | Scale Trigger | Action |
|--------|---------------|--------|
| CPU Utilization | > 70% for 2 min | Add 1 container instance |
| Memory | > 80% for 2 min | Add 1 container instance |
| Request Count | > 1000 req/sec | Add 2 container instances |
| Queue Depth | > 500 messages | Scale Lambda concurrency |
| Database Connections | > 80% pool | Scale connection pool |

---

## 8. Implementation Phases

### Phase 1: Foundation (MVP)

**Objectives:**
- Core platform infrastructure
- User authentication and business management
- WhatsApp Business API integration
- Basic CRM functionality
- Simple analytics dashboard

**Deliverables:**
- [ ] User registration and authentication
- [ ] Business profile management
- [ ] WhatsApp Business connection
- [ ] Contact management (CRM)
- [ ] Message history view
- [ ] Basic analytics dashboard
- [ ] Subscription management (Start plan)

### Phase 2: Multi-Channel & AI

**Objectives:**
- Facebook and Instagram integration
- TikTok Business integration
- AI-powered insights
- Lead scoring
- Content recommendations

**Deliverables:**
- [ ] Facebook Page connection
- [ ] Instagram Business connection
- [ ] TikTok Business connection
- [ ] Sentiment analysis
- [ ] Intent classification
- [ ] Lead scoring model
- [ ] Optimal posting time recommendations
- [ ] Content performance analytics
- [ ] Growth plan activation

### Phase 3: Automation & Advanced Features

**Objectives:**
- Marketing automation
- Message templates
- Post scheduling
- Advanced reporting
- Team collaboration

**Deliverables:**
- [ ] Automation rule builder
- [ ] Message template management
- [ ] Content calendar
- [ ] Post scheduling
- [ ] Bulk messaging
- [ ] PDF/Excel reports
- [ ] Team member management
- [ ] Role-based permissions
- [ ] Elite plan activation

### Phase 4: Scale & Optimize

**Objectives:**
- Performance optimization
- Advanced AI features
- Mobile application
- Third-party integrations
- Enterprise features

**Deliverables:**
- [ ] Progressive Web App
- [ ] Google Sheets integration
- [ ] Advanced AI recommendations
- [ ] A/B testing for content
- [ ] Competitor analysis
- [ ] White-label options
- [ ] API for third-party developers

---

## 9. Technology Stack Summary

### Frontend
| Layer | Technology |
|-------|------------|
| Framework | Next.js 14 (React) |
| Styling | Tailwind CSS |
| State Management | Zustand |
| Data Fetching | TanStack Query |
| Charts | Recharts |
| Forms | React Hook Form + Zod |

### Backend
| Layer | Technology |
|-------|------------|
| API Framework | NestJS (Node.js) |
| Database ORM | Prisma |
| Authentication | Passport.js + JWT |
| Validation | class-validator |
| Queue | Bull (Redis-based) |
| WebSocket | Socket.io |

### AI/ML
| Component | Technology |
|-----------|------------|
| ML Framework | Python + FastAPI |
| NLP | Transformers (Hugging Face) |
| ML Models | XGBoost, scikit-learn |
| Model Serving | SageMaker Endpoints |
| Feature Store | Feast |

### Infrastructure
| Layer | Technology |
|-------|------------|
| Cloud Provider | AWS |
| Containers | Docker + ECS Fargate |
| Database | PostgreSQL (RDS) |
| Cache | Redis (ElastiCache) |
| Document Store | MongoDB (DocumentDB) |
| Storage | S3 |
| CDN | CloudFront |
| Monitoring | CloudWatch + Datadog |

---

## 10. Payment Integration (FCFA & Mobile Money)

### 10.1 Payment Architecture Overview

```mermaid
flowchart TB
    subgraph Client Layer
        WebApp[Web Application]
        MobileApp[PWA / Mobile App]
    end

    subgraph Payment Gateway
        PaymentService[Payment Service]
        PaymentOrchestrator[Payment Orchestrator]
        WebhookHandler[Webhook Handler]
    end

    subgraph Mobile Money Providers
        TMoney[T-Money - Togocom]
        Flooz[Flooz - Moov Africa]
    end

    subgraph International Payments
        Stripe[Stripe]
        PayPal[PayPal]
        PayStack[PayStack]
    end

    subgraph Banking
        Ecobank[Ecobank Togo]
        BIA[Bank of Africa]
        UTB[Union Togolaise de Banque]
    end

    subgraph Data Layer
        PaymentDB[(Payment Records)]
        SubscriptionDB[(Subscriptions)]
        InvoiceDB[(Invoices)]
    end

    WebApp --> PaymentService
    MobileApp --> PaymentService
    
    PaymentService --> PaymentOrchestrator
    PaymentOrchestrator --> TMoney
    PaymentOrchestrator --> Flooz
    PaymentOrchestrator --> PayStack
    PaymentOrchestrator --> Stripe
    PaymentOrchestrator --> Banking
    
    TMoney --> WebhookHandler
    Flooz --> WebhookHandler
    PayStack --> WebhookHandler
    Stripe --> WebhookHandler
    
    WebhookHandler --> PaymentDB
    PaymentService --> SubscriptionDB
    PaymentService --> InvoiceDB
```

### 10.2 Supported Payment Methods

| Method | Provider | Type | Min Amount | Max Amount | Processing Time |
|--------|----------|------|------------|------------|-----------------|
| **T-Money** | Togocom | Mobile Money | 100 FCFA | 1,000,000 FCFA | Instant |
| **Flooz** | Moov Africa | Mobile Money | 100 FCFA | 2,000,000 FCFA | Instant |
| **PayStack** | PayStack | Card/Bank | 500 FCFA | 10,000,000 FCFA | Instant - 24h |
| **Bank Transfer** | Ecobank, BIA, UTB | Bank | 5,000 FCFA | No limit | 1-3 business days |
| **Visa/Mastercard** | Stripe/PayStack | Card | 500 FCFA | No limit | Instant |

### 10.3 Mobile Money Integration Details

#### 10.3.1 T-Money Integration (Togocom)

```mermaid
sequenceDiagram
    participant User as Business Owner
    participant App as Visibiz AI
    participant TMoney as T-Money API
    participant Subscriber as Mobile Subscriber

    Note over User,Subscriber: Subscription Payment Flow

    User->>App: Select T-Money Payment
    App->>TMoney: Initiate Payment Request
    Note right of App: POST /api/v1/payments/initiate
    TMoney-->>App: Payment Reference
    App-->>User: Display Payment Instructions
    
    User->>Subscriber: USSD: *145*4*amount*code#
    Subscriber->>TMoney: Process Payment
    TMoney->>TMoney: Validate & Process
    TMoney-->>Subscriber: SMS Confirmation
    TMoney->>App: Webhook Callback
    App->>App: Update Subscription
    App-->>User: Payment Confirmed
```

**T-Money API Configuration:**
```typescript
interface TMoneyConfig {
  baseUrl: string;           // 'https://api.tmoney.tg/v1'
  merchantCode: string;      // Merchant identifier
  apiKey: string;            // API key (encrypted)
  secretKey: string;         // Secret for signature
  callbackUrl: string;       // Webhook URL
  timeout: number;           // Request timeout (ms)
}

interface TMoneyPaymentRequest {
  reference: string;         // Unique payment reference
  amount: number;            // Amount in FCFA
  currency: 'XOF';           // FCFA currency code
  phoneNumber: string;       // Customer phone (Togocom)
  description: string;       // Payment description
  customerEmail?: string;    // Optional email
  customerName?: string;     // Optional name
}

interface TMoneyPaymentResponse {
  transactionId: string;     // T-Money transaction ID
  reference: string;         // Our reference
  status: 'pending' | 'success' | 'failed';
  message: string;           // Status message
  paymentCode?: string;      // Code for USSD payment
}
```

#### 10.3.2 Flooz Integration (Moov Africa)

```mermaid
sequenceDiagram
    participant User as Business Owner
    participant App as Visibiz AI
    participant Flooz as Flooz API
    participant Subscriber as Mobile Subscriber

    Note over User,Subscriber: Subscription Payment Flow

    User->>App: Select Flooz Payment
    App->>Flooz: Initiate Payment Request
    Note right of App: POST /api/v1/payments/flooz/initiate
    Flooz-->>App: Payment Session
    App-->>User: Display Payment Instructions
    
    User->>Subscriber: USSD: *155*amount*code#
    Subscriber->>Flooz: Process Payment
    Flooz->>Flooz: Validate & Process
    Flooz-->>Subscriber: SMS Confirmation
    Flooz->>App: Webhook Callback
    App->>App: Update Subscription
    App-->>User: Payment Confirmed
```

**Flooz API Configuration:**
```typescript
interface FloozConfig {
  baseUrl: string;           // 'https://api.flooz.tg/v1'
  partnerId: string;         // Partner identifier
  apiKey: string;            // API key (encrypted)
  secretKey: string;         // Secret for signature
  callbackUrl: string;       // Webhook URL
  timeout: number;           // Request timeout (ms)
}

interface FloozPaymentRequest {
  reference: string;         // Unique payment reference
  amount: number;            // Amount in FCFA
  currency: 'XOF';           // FCFA currency code
  phoneNumber: string;       // Customer phone (Moov)
  description: string;       // Payment description
  metadata?: object;         // Additional metadata
}
```

### 10.4 Payment Database Schema

```sql
-- Payment methods table
CREATE TABLE payment_methods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id),
    type VARCHAR(50) NOT NULL,           -- 'tmoney', 'flooz', 'card', 'bank'
    provider VARCHAR(50) NOT NULL,       -- 'togocom', 'moov', 'paystack', 'stripe'
    identifier VARCHAR(100),             -- Phone number or card last 4 digits
    is_default BOOLEAN DEFAULT false,
    is_verified BOOLEAN DEFAULT false,
    metadata JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Payments table
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id),
    subscription_id UUID REFERENCES subscriptions(id),
    invoice_id UUID REFERENCES invoices(id),
    
    -- Payment details
    amount_xof DECIMAL(12, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'XOF',
    description TEXT,
    
    -- Provider information
    payment_method_id UUID REFERENCES payment_methods(id),
    provider VARCHAR(50) NOT NULL,
    provider_transaction_id VARCHAR(100),
    provider_reference VARCHAR(100),
    
    -- Status tracking
    status VARCHAR(20) NOT NULL DEFAULT 'pending',  -- pending, processing, success, failed, refunded
    failure_reason TEXT,
    
    -- Timestamps
    initiated_at TIMESTAMP DEFAULT NOW(),
    completed_at TIMESTAMP,
    refunded_at TIMESTAMP,
    
    -- Metadata
    metadata JSONB,
    
    -- Indexes
    INDEX idx_payments_business (business_id),
    INDEX idx_payments_status (status),
    INDEX idx_payments_provider (provider, provider_transaction_id)
);

-- Invoices table
CREATE TABLE invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id),
    subscription_id UUID REFERENCES subscriptions(id),
    
    -- Invoice details
    invoice_number VARCHAR(50) UNIQUE NOT NULL,
    invoice_date DATE NOT NULL,
    due_date DATE NOT NULL,
    
    -- Amounts
    subtotal_xof DECIMAL(12, 2) NOT NULL,
    tax_xof DECIMAL(12, 2) DEFAULT 0,
    total_xof DECIMAL(12, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'XOF',
    
    -- Status
    status VARCHAR(20) NOT NULL DEFAULT 'draft',  -- draft, sent, paid, overdue, cancelled
    
    -- Line items
    items JSONB NOT NULL,  -- [{description, quantity, unit_price, total}]
    
    -- Timestamps
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    paid_at TIMESTAMP,
    
    -- PDF URL
    pdf_url TEXT
);

-- Subscription billing history
CREATE TABLE billing_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id),
    subscription_id UUID REFERENCES subscriptions(id),
    
    -- Billing period
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    
    -- Plan details at time of billing
    plan_type VARCHAR(20) NOT NULL,
    amount_xof DECIMAL(12, 2) NOT NULL,
    
    -- Payment reference
    payment_id UUID REFERENCES payments(id),
    invoice_id UUID REFERENCES invoices(id),
    
    -- Status
    status VARCHAR(20) NOT NULL,  -- pending, paid, failed
    
    created_at TIMESTAMP DEFAULT NOW()
);

-- Payment webhooks log
CREATE TABLE payment_webhooks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider VARCHAR(50) NOT NULL,
    event_type VARCHAR(100) NOT NULL,
    payload JSONB NOT NULL,
    signature VARCHAR(255),
    processed BOOLEAN DEFAULT false,
    processing_error TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    processed_at TIMESTAMP
);
```

### 10.5 Payment API Endpoints

```
# Payment Methods
GET    /api/v1/businesses/:id/payment-methods        # List payment methods
POST   /api/v1/businesses/:id/payment-methods        # Add payment method
PUT    /api/v1/payment-methods/:id                   # Update payment method
DELETE /api/v1/payment-methods/:id                   # Remove payment method
PUT    /api/v1/payment-methods/:id/default           # Set as default

# Payments
POST   /api/v1/payments/initiate                     # Initiate payment
GET    /api/v1/payments/:id                          # Get payment status
POST   /api/v1/payments/:id/verify                   # Manual verification
POST   /api/v1/payments/:id/refund                   # Request refund

# Webhooks (Public)
POST   /api/v1/webhooks/tmoney                       # T-Money callback
POST   /api/v1/webhooks/flooz                        # Flooz callback
POST   /api/v1/webhooks/paystack                     # PayStack callback
POST   /api/v1/webhooks/stripe                       # Stripe callback

# Invoices
GET    /api/v1/businesses/:id/invoices               # List invoices
GET    /api/v1/invoices/:id                          # Get invoice details
GET    /api/v1/invoices/:id/download                 # Download PDF
POST   /api/v1/invoices/:id/pay                      # Pay invoice

# Billing
GET    /api/v1/businesses/:id/billing/history        # Billing history
GET    /api/v1/businesses/:id/billing/upcoming       # Upcoming charges
POST   /api/v1/businesses/:id/billing/preview        # Preview plan change
```

### 10.6 Payment Flow Implementation

```typescript
// Payment Service Implementation
class PaymentService {
  private tmoneyClient: TMoneyClient;
  private floozClient: FloozClient;
  private paystackClient: PayStackClient;

  async initiatePayment(request: PaymentRequest): Promise<PaymentResponse> {
    // 1. Validate request
    await this.validatePaymentRequest(request);
    
    // 2. Create payment record
    const payment = await this.createPaymentRecord(request);
    
    // 3. Route to appropriate provider
    let providerResponse: ProviderResponse;
    
    switch (request.paymentMethod) {
      case 'tmoney':
        providerResponse = await this.tmoneyClient.initiatePayment({
          reference: payment.id,
          amount: request.amount,
          phoneNumber: request.phoneNumber,
          description: `Visibiz AI - ${request.planName}`,
        });
        break;
        
      case 'flooz':
        providerResponse = await this.floozClient.initiatePayment({
          reference: payment.id,
          amount: request.amount,
          phoneNumber: request.phoneNumber,
          description: `Visibiz AI - ${request.planName}`,
        });
        break;
        
      case 'card':
        providerResponse = await this.paystackClient.initializeTransaction({
          reference: payment.id,
          amount: request.amount,
          email: request.email,
          callbackUrl: `${config.appUrl}/payment/callback`,
        });
        break;
    }
    
    // 4. Update payment with provider details
    await this.updatePaymentProviderDetails(payment.id, providerResponse);
    
    // 5. Return payment instructions
    return {
      paymentId: payment.id,
      status: 'pending',
      instructions: this.generateInstructions(request.paymentMethod, providerResponse),
      expiresAt: this.calculateExpiry(request.paymentMethod),
    };
  }

  async handleWebhook(provider: string, payload: any, signature: string): Promise<void> {
    // 1. Verify signature
    if (!this.verifyWebhookSignature(provider, payload, signature)) {
      throw new Error('Invalid webhook signature');
    }
    
    // 2. Log webhook
    const webhookLog = await this.logWebhook(provider, payload);
    
    // 3. Process based on provider
    try {
      const paymentData = this.parseWebhookPayload(provider, payload);
      
      // 4. Update payment status
      await this.updatePaymentStatus(paymentData.reference, {
        status: paymentData.status,
        providerTransactionId: paymentData.transactionId,
        completedAt: paymentData.status === 'success' ? new Date() : null,
      });
      
      // 5. If successful, activate subscription
      if (paymentData.status === 'success') {
        await this.activateSubscription(paymentData.reference);
        await this.sendPaymentConfirmation(paymentData.reference);
      }
      
      // 6. Mark webhook as processed
      await this.markWebhookProcessed(webhookLog.id);
      
    } catch (error) {
      await this.markWebhookFailed(webhookLog.id, error.message);
      throw error;
    }
  }

  private generateInstructions(method: string, response: any): PaymentInstructions {
    switch (method) {
      case 'tmoney':
        return {
          type: 'ussd',
          steps: [
            'Composez *145*4# sur votre téléphone Togocom',
            `Entrez le montant: ${response.amount} FCFA`,
            `Entrez le code: ${response.paymentCode}`,
            'Confirmez avec votre code secret T-Money',
          ],
          ussdCode: `*145*4*${response.amount}*${response.paymentCode}#`,
        };
        
      case 'flooz':
        return {
          type: 'ussd',
          steps: [
            'Composez *155# sur votre téléphone Moov',
            `Entrez le montant: ${response.amount} FCFA`,
            `Entrez le code: ${response.paymentCode}`,
            'Confirmez avec votre code secret Flooz',
          ],
          ussdCode: `*155*${response.amount}*${response.paymentCode}#`,
        };
        
      case 'card':
        return {
          type: 'redirect',
          steps: [
            'Vous allez être redirigé vers PayStack',
            'Entrez vos informations de carte',
            'Confirmez le paiement',
          ],
          redirectUrl: response.authorizationUrl,
        };
    }
  }
}
```

### 10.7 Subscription Billing Logic

```typescript
// Subscription Billing Service
class SubscriptionBillingService {
  
  async processSubscriptionRenewal(businessId: string): Promise<void> {
    // 1. Get subscription details
    const subscription = await this.getSubscription(businessId);
    
    // 2. Check if renewal is due
    if (!this.isRenewalDue(subscription)) {
      return;
    }
    
    // 3. Get default payment method
    const paymentMethod = await this.getDefaultPaymentMethod(businessId);
    
    if (!paymentMethod) {
      await this.handleNoPaymentMethod(subscription);
      return;
    }
    
    // 4. Create invoice
    const invoice = await this.createInvoice(subscription);
    
    // 5. Attempt payment
    try {
      const payment = await this.attemptPayment({
        businessId,
        paymentMethodId: paymentMethod.id,
        amount: subscription.monthlyPriceXof,
        invoiceId: invoice.id,
        description: `Visibiz AI - ${subscription.planType} - ${invoice.periodStart}`,
      });
      
      // 6. If successful, extend subscription
      if (payment.status === 'success') {
        await this.extendSubscription(subscription.id);
        await this.sendRenewalConfirmation(businessId);
      }
    } catch (error) {
      await this.handlePaymentFailure(subscription, error);
    }
  }

  async handlePaymentFailure(subscription: Subscription, error: Error): Promise<void> {
    // Increment retry count
    const retryCount = subscription.retryCount + 1;
    
    if (retryCount >= 3) {
      // After 3 failures, downgrade to free plan
      await this.downgradeToFreePlan(subscription.businessId);
      await this.sendDowngradeNotification(subscription.businessId);
    } else {
      // Schedule retry in 2 days
      await this.scheduleRetry(subscription.id, retryCount, 2);
      await this.sendPaymentFailureNotification(subscription.businessId, retryCount);
    }
  }

  async upgradePlan(businessId: string, newPlan: PlanType): Promise<UpgradeResult> {
    const currentSubscription = await this.getSubscription(businessId);
    const newPlanDetails = await this.getPlanDetails(newPlan);
    
    // Calculate prorated amount
    const daysRemaining = this.daysRemainingInPeriod(currentSubscription);
    const creditAmount = this.calculateProratedCredit(
      currentSubscription,
      daysRemaining
    );
    
    const chargeAmount = newPlanDetails.monthlyPriceXof - creditAmount;
    
    if (chargeAmount > 0) {
      // Process immediate payment for upgrade
      const payment = await this.processImmediatePayment(businessId, chargeAmount);
      
      if (payment.status !== 'success') {
        throw new Error('Payment failed for plan upgrade');
      }
    }
    
    // Update subscription
    await this.updateSubscriptionPlan(businessId, newPlan);
    
    return {
      success: true,
      chargedAmount: Math.max(0, chargeAmount),
      newPeriodStart: new Date(),
      newPeriodEnd: this.calculatePeriodEnd(newPlan),
    };
  }
}
```

### 10.8 Payment Security Measures

| Measure | Implementation |
|---------|----------------|
| **Encryption** | AES-256 for stored payment data, TLS 1.3 for transmission |
| **Tokenization** | No raw card numbers stored; use provider tokens |
| **Webhook Verification** | HMAC signature validation for all webhooks |
| **Idempotency** | Unique payment references prevent duplicate charges |
| **Rate Limiting** | Max 5 payment attempts per minute per business |
| **Fraud Detection** | Velocity checks, amount limits, suspicious pattern detection |
| **Audit Trail** | All payment actions logged with timestamps and IP addresses |
| **PCI Compliance** | Using PayStack/Stripe for card processing (no direct card handling) |

### 10.9 Payment Error Handling

```typescript
enum PaymentErrorCode {
  INSUFFICIENT_FUNDS = 'INSUFFICIENT_FUNDS',
  INVALID_PHONE_NUMBER = 'INVALID_PHONE_NUMBER',
  PROVIDER_UNAVAILABLE = 'PROVIDER_UNAVAILABLE',
  TRANSACTION_TIMEOUT = 'TRANSACTION_TIMEOUT',
  INVALID_PIN = 'INVALID_PIN',
  DAILY_LIMIT_EXCEEDED = 'DAILY_LIMIT_EXCEEDED',
  ACCOUNT_SUSPENDED = 'ACCOUNT_SUSPENDED',
  NETWORK_ERROR = 'NETWORK_ERROR',
}

const errorMessages: Record<PaymentErrorCode, { fr: string; recoveryAction: string }> = {
  [PaymentErrorCode.INSUFFICIENT_FUNDS]: {
    fr: 'Solde insuffisant. Veuillez recharger votre compte et réessayer.',
    recoveryAction: 'retry_after_topup',
  },
  [PaymentErrorCode.INVALID_PHONE_NUMBER]: {
    fr: 'Numéro de téléphone invalide. Vérifiez le numéro et réessayer.',
    recoveryAction: 'update_phone_number',
  },
  [PaymentErrorCode.PROVIDER_UNAVAILABLE]: {
    fr: 'Service temporairement indisponible. Veuillez réessayer dans quelques minutes.',
    recoveryAction: 'retry_later',
  },
  [PaymentErrorCode.TRANSACTION_TIMEOUT]: {
    fr: 'La transaction a expiré. Veuillez réessayer.',
    recoveryAction: 'retry',
  },
  [PaymentErrorCode.INVALID_PIN]: {
    fr: 'Code PIN incorrect. Veuillez vérifier et réessayer.',
    recoveryAction: 'retry_with_correct_pin',
  },
  [PaymentErrorCode.DAILY_LIMIT_EXCEEDED]: {
    fr: 'Limite journalière dépassée. Veuillez réessayer demain ou utiliser un autre moyen.',
    recoveryAction: 'try_alternative_method',
  },
  [PaymentErrorCode.ACCOUNT_SUSPENDED]: {
    fr: 'Votre compte mobile money est suspendu. Contactez votre opérateur.',
    recoveryAction: 'contact_provider',
  },
  [PaymentErrorCode.NETWORK_ERROR]: {
    fr: 'Erreur réseau. Vérifiez votre connexion et réessayer.',
    recoveryAction: 'check_connection_retry',
  },
};
```

### 10.10 Payment Provider Configuration

```typescript
// Environment-specific configuration
const paymentConfig = {
  development: {
    tmoney: {
      baseUrl: 'https://sandbox.api.tmoney.tg/v1',
      merchantCode: 'VISIBIZ_DEV',
      callbackUrl: 'https://dev.visibiz.ai/api/v1/webhooks/tmoney',
    },
    flooz: {
      baseUrl: 'https://sandbox.api.flooz.tg/v1',
      partnerId: 'VISIBIZ_DEV',
      callbackUrl: 'https://dev.visibiz.ai/api/v1/webhooks/flooz',
    },
    paystack: {
      baseUrl: 'https://api.paystack.co',
      callbackUrl: 'https://dev.visibiz.ai/api/v1/webhooks/paystack',
    },
  },
  production: {
    tmoney: {
      baseUrl: 'https://api.tmoney.tg/v1',
      merchantCode: process.env.TMONEY_MERCHANT_CODE,
      callbackUrl: 'https://api.visibiz.ai/api/v1/webhooks/tmoney',
    },
    flooz: {
      baseUrl: 'https://api.flooz.tg/v1',
      partnerId: process.env.FLOOZ_PARTNER_ID,
      callbackUrl: 'https://api.visibiz.ai/api/v1/webhooks/flooz',
    },
    paystack: {
      baseUrl: 'https://api.paystack.co',
      callbackUrl: 'https://api.visibiz.ai/api/v1/webhooks/paystack',
    },
  },
};
```

---

## 11. Cost Estimation (Monthly)

### Infrastructure Costs (AWS)

| Component | Monthly Cost (USD) |
|-----------|-------------------|
| ECS Fargate (4 vCPU, 8GB) | $150 |
| RDS PostgreSQL (db.r5.large) | $180 |
| ElastiCache Redis | $80 |
| DocumentDB | $200 |
| S3 Storage (100GB) | $2.5 |
| CloudFront | $50 |
| SageMaker Endpoints | $300 |
| Other (Lambda, SQS, SNS) | $50 |
| **Total Infrastructure** | **~$1,012/month** |

### Development Team (Recommended)

| Role | Count |
|------|-------|
| Full-stack Developer | 2 |
| Backend Developer | 1 |
| ML Engineer | 1 |
| DevOps Engineer | 0.5 |
| UI/UX Designer | 0.5 |
| Product Manager | 0.5 |

---

## 12. Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| WhatsApp API policy changes | High | Multi-channel strategy, Template diversification |
| TikTok API limitations | Medium | Graceful degradation, Alternative features |
| AI model accuracy | Medium | Continuous training, Human review option |
| Data breach | Critical | Encryption, Security audits, Incident response plan |
| Payment integration (FCFA) | Medium | Mobile Money APIs, Local payment partners |
| Internet connectivity in Togo | Medium | Offline-first features, Low-bandwidth optimization |
| Competition from Meta Business Suite | High | Focus on local market, AI differentiation |

---

## 13. Success Metrics

### Business KPIs
- Monthly Recurring Revenue (MRR)
- Customer Acquisition Cost (CAC)
- Lifetime Value (LTV)
- Churn Rate
- Net Promoter Score (NPS)

### Product KPIs
- Daily Active Users (DAU)
- Messages processed per day
- AI insight adoption rate
- Automation usage rate
- Platform connection success rate

### Technical KPIs
- API response time (p95 < 200ms)
- Uptime (99.9% SLA)
- Error rate (< 0.1%)
- Message delivery success rate (> 99%)
- AI model accuracy (> 85%)

---

## Appendix A: API Request/Response Examples

### Create Business
```json
// POST /api/v1/businesses
// Request
{
  "name": "Boutique Elegance",
  "industry": "fashion",
  "city": "Lomé",
  "country": "TG",
  "timezone": "Africa/Lome"
}

// Response
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "Boutique Elegance",
  "slug": "boutique-elegance",
  "industry": "fashion",
  "city": "Lomé",
  "country": "TG",
  "timezone": "Africa/Lome",
  "settings": {
    "language": "fr",
    "currency": "XOF"
  },
  "created_at": "2026-02-12T15:00:00Z"
}
```

### Get AI Insights
```json
// GET /api/v1/businesses/{id}/insights/recommendations
// Response
{
  "business_id": "550e8400-e29b-41d4-a716-446655440000",
  "generated_at": "2026-02-12T15:00:00Z",
  "recommendations": [
    {
      "type": "posting_time",
      "platform": "tiktok",
      "recommendation": "Publier une vidéo courte à 19h30",
      "reason": "Pic d'engagement détecté à Lomé",
      "expected_impact": "+28% engagement"
    },
    {
      "type": "lead_followup",
      "platform": "whatsapp",
      "recommendation": "Relancer 14 prospects chauds",
      "reason": "Intention d'achat détectée",
      "leads": ["contact_id_1", "contact_id_2"]
    },
    {
      "type": "content",
      "platform": "facebook",
      "recommendation": "Mettre en avant la promo Pack Duo",
      "reason": "Tendance de recherche détectée",
      "expected_impact": "+15% messages"
    }
  ],
  "hot_leads_count": 14,
  "optimal_times": {
    "whatsapp": "09:00, 18:00",
    "facebook": "12:00, 19:00",
    "tiktok": "19:30, 21:00"
  }
}
```

---

## Appendix B: Glossary

| Term | Definition |
|------|------------|
| **Social Commerce** | Selling products directly through social media platforms |
| **Lead Scoring** | Ranking prospects by likelihood to convert |
| **Webhook** | HTTP callback for real-time event notifications |
| **OAuth** | Open standard for access delegation |
| **FCFA** | Franc CFA, currency used in West Africa |
| **PME** | Petites et Moyennes Entreprises (SMEs) |
| **CRM** | Customer Relationship Management |

---

*Document Version: 1.0*
*Last Updated: February 2026*
*Author: Architecture Team*
