# WhatsApp Business API Integration Plan

## Overview

This document outlines the implementation plan for integrating WhatsApp Business API into Visibiz AI, enabling Togolese SMEs to manage customer conversations directly from the dashboard.

---

## Architecture

```mermaid
flowchart TB
    subgraph Meta
        WA[WhatsApp Business API]
    end
    
    subgraph Vercel - Next.js App
        subgraph API Routes
            Webhook[/api/webhooks/whatsapp]
            Send[/api/whatsapp/send]
            Verify[/api/whatsapp/verify]
        end
        
        subgraph Lib
            WSLib[whatsapp.ts]
        end
    end
    
    subgraph Supabase
        DB[(PostgreSQL)]
        RT[Realtime]
    end
    
    subgraph Client
        Dashboard[Messages Page]
    end
    
    WA -->|POST - Incoming Messages| Webhook
    Webhook -->|Verify Token| WA
    Webhook -->|Store| DB
    Webhook -->|Notify| RT
    
    Dashboard -->|Send Message| Send
    Send -->|API Call| WA
    Send -->|Store| DB
    
    Dashboard -->|Subscribe| RT
    RT -->|New Message| Dashboard
    
    WSLib --> Send
    WSLib --> Webhook
```

---

## Prerequisites

### 1. Meta Business Account Setup

Before implementing, you need:

1. **Meta Business Account** - Create at [business.facebook.com](https://business.facebook.com)
2. **WhatsApp Business API Access** - Apply through Meta
3. **Phone Number** - A dedicated number for WhatsApp Business
4. **App Credentials**:
   - `WA_PHONE_NUMBER_ID` - From WhatsApp Business Settings
   - `WA_BUSINESS_ACCOUNT_ID` - From Business Manager
   - `WA_ACCESS_TOKEN` - Permanent token from App Dashboard
   - `WA_APP_SECRET` - From App Settings
   - `WA_VERIFY_TOKEN` - Custom token you create for webhook verification

### 2. Environment Variables

Add to `.env.local`:

```env
# WhatsApp Business API
NEXT_PUBLIC_WHATSAPP_ENABLED=true
WA_PHONE_NUMBER_ID=your_phone_number_id
WA_BUSINESS_ACCOUNT_ID=your_business_account_id
WA_ACCESS_TOKEN=your_permanent_access_token
WA_APP_SECRET=your_app_secret
WA_VERIFY_TOKEN=your_custom_verify_token
```

---

## Implementation Plan

### Phase 1: Core Infrastructure

#### 1.1 WhatsApp Service Library

Create `app/lib/whatsapp.ts` with:

- `sendTextMessage()` - Send text messages
- `sendTemplateMessage()` - Send template messages
- `markAsRead()` - Mark messages as read
- `verifyWebhook()` - Verify webhook challenges
- `parseWebhookPayload()` - Parse incoming webhook data
- `getBusinessPhoneNumber()` - Get business phone from config

#### 1.2 Type Definitions

Create `app/types/whatsapp.ts` with:

- `WhatsAppMessage` - Message structure
- `WhatsAppContact` - Contact structure  
- `WhatsAppWebhookPayload` - Webhook payload structure
- `WhatsAppSendMessageResponse` - API response structure

### Phase 2: API Endpoints

#### 2.1 Webhook Endpoint

Create `app/app/api/webhooks/whatsapp/route.ts`:

**GET** - Webhook verification:
```
GET /api/webhooks/whatsapp?hub.mode=subscribe&hub.challenge=CHALLENGE&hub.verify_token=TOKEN
```

**POST** - Receive messages:
```json
{
  "entry": [{
    "changes": [{
      "value": {
        "messages": [{
          "from": "22890000000",
          "id": "wamid.xxx",
          "text": {"body": "Hello!"},
          "timestamp": "1234567890"
        }]
      }
    }]
  }]
}
```

#### 2.2 Send Message Endpoint

Create `app/app/api/whatsapp/send/route.ts`:

**POST** - Send a message:
```json
{
  "to": "22890000000",
  "type": "text",
  "content": "Hello from Visibiz!"
}
```

#### 2.3 Verify Token Endpoint

Create `app/app/api/whatsapp/verify/route.ts`:

**POST** - Verify a phone number can receive WhatsApp messages

### Phase 3: Database Integration

#### 3.1 Message Processing Flow

1. Receive webhook POST
2. Parse message data
3. Find or create contact by phone number
4. Store message in `messages` table
5. Update `contacts.last_contact_at`
6. Trigger realtime notification

#### 3.2 Contact Auto-Creation

When a message arrives from an unknown number:
1. Create new contact with phone number
2. Set platform to `whatsapp`
3. Link to business via WhatsApp account configuration
4. Set segment to `new`

### Phase 4: Frontend Integration

#### 4.1 Messages Page Updates

Update `app/app/(dashboard)/dashboard/messages/page.tsx`:

1. Add WhatsApp message sending capability
2. Subscribe to realtime updates for new messages
3. Show WhatsApp icon for WhatsApp contacts
4. Add message status indicators - sent, delivered, read

#### 4.2 Real-time Updates

Use Supabase Realtime for live message updates:

```typescript
const channel = supabase
  .channel('messages')
  .on('postgres_changes', {
    event: 'INSERT',
    schema: 'public',
    table: 'messages'
  }, handleNewMessage)
  .subscribe()
```

---

## File Structure

```
app/
├── app/
│   └── api/
│       ├── webhooks/
│       │   └── whatsapp/
│       │       └── route.ts      # Webhook handler
│       └── whatsapp/
│           ├── send/
│           │   └── route.ts      # Send messages
│           └── verify/
│               └── route.ts      # Verify numbers
├── lib/
│   └── whatsapp.ts               # WhatsApp service functions
├── types/
│   └── whatsapp.ts               # TypeScript types
└── hooks/
    └── useWhatsApp.ts            # React hook for WhatsApp
```

---

## Security Considerations

### 1. Webhook Verification

Always verify incoming webhooks:

```typescript
// Verify X-Hub-Signature-256 header
const signature = request.headers.get('x-hub-signature-256')
const expectedSignature = `sha256=${hmacSha256(payload, WA_APP_SECRET)}`
```

### 2. Rate Limiting

WhatsApp has rate limits:
- 80 messages per second per phone number
- Implement queue for bulk messaging

### 3. Message Templates

For first contact outside 24-hour window:
- Must use approved message templates
- Templates must be approved by Meta

---

## Testing

### Local Development

1. Use ngrok to expose local server:
   ```bash
   ngrok http 3000
   ```

2. Configure webhook URL in Meta App:
   ```
   https://your-ngrok-url.ngrok.io/api/webhooks/whatsapp
   ```

3. Use Meta's test numbers for development

### Test Cases

1. Webhook verification challenge
2. Receive text message
3. Send text message
4. Contact auto-creation
5. Real-time notification
6. Error handling - invalid token, rate limits

---

## Deployment Checklist

- [ ] Configure production webhook URL in Meta App
- [ ] Set production environment variables in Vercel
- [ ] Test webhook verification
- [ ] Test message sending
- [ ] Enable Supabase Realtime for messages table
- [ ] Monitor error logs

---

## Cost Considerations

### WhatsApp Business API Pricing

- **First 1000 conversations/month**: Free
- **User-initiated conversations**: ~$0.0088 USD (~5.5 FCFA)
- **Business-initiated conversations**: ~$0.0147 USD (~9 FCFA)

### Optimization Tips

1. Respond within 24-hour window to avoid template costs
2. Use templates for notifications, not marketing
3. Batch messages when possible

---

## Next Steps

1. Switch to Code mode to implement the files
2. Create the WhatsApp service library
3. Create the webhook endpoint
4. Create the send message endpoint
5. Update the messages page
6. Add realtime subscriptions
7. Test with Meta's test phone numbers

---

*Plan created: 2026-02-16*
