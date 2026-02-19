# WhatsApp Business API Setup Guide

This guide walks you through setting up WhatsApp Business API integration for Visibiz AI.

## Prerequisites

- A Meta Business account
- A Facebook Developer account
- A phone number to use for WhatsApp Business (not linked to any existing WhatsApp account)

## Step 1: Create a Meta App

1. Go to [Meta for Developers](https://developers.facebook.com/apps/)
2. Click **Create App**
3. Select **Business** as the app type
4. Fill in the app details:
   - **App Name**: Visibiz AI (or your preferred name)
   - **App Contact Email**: Your email
   - **Business Account**: Select or create a business account
5. Click **Create App**

## Step 2: Add WhatsApp to Your App

1. In your app dashboard, click **Add Products**
2. Find **WhatsApp** and click **Set Up**
3. This will add WhatsApp Business API to your app

## Step 3: Get Your Credentials

### Phone Number ID

1. Go to **WhatsApp** > **Phone Numbers** in your app dashboard
2. You'll see a test phone number provided by Meta
3. Copy the **Phone Number ID** (this is `WHATSAPP_PHONE_NUMBER_ID`)

### Access Token

1. Go to **WhatsApp** > **API Setup**
2. Under **Access Token**, you'll see a temporary token
3. For production, create a permanent token:
   - Go to **App Settings** > **Basic**
   - Scroll to **Generate Access Token**
   - Select **System User** or create one
   - Select the WhatsApp permissions needed
   - Generate and copy the token (this is `WHATSAPP_ACCESS_TOKEN`)

### App Secret

1. Go to **App Settings** > **Basic**
2. Find **App Secret** and click **Show**
3. Copy the secret (this is `WHATSAPP_APP_SECRET`)

### Webhook Verify Token

This is a custom string you create yourself. It can be any random string (e.g., `visibiz_whatsapp_verify_2024`). This token is used to verify that webhook requests are coming from Meta.

## Step 4: Configure Environment Variables

Add these variables to your `.env.local` file:

```env
# WhatsApp Business API
WHATSAPP_PHONE_NUMBER_ID=your_phone_number_id
WHATSAPP_ACCESS_TOKEN=your_access_token
WHATSAPP_WEBHOOK_VERIFY_TOKEN=your_custom_verify_token
WHATSAPP_APP_SECRET=your_app_secret
```

## Step 5: Set Up Webhooks

### For Local Development (using ngrok)

1. Install ngrok: `npm install -g ngrok`
2. Start your development server: `npm run dev`
3. In another terminal, run: `ngrok http 3000`
4. Copy the HTTPS URL (e.g., `https://abc123.ngrok.io`)

### Configure Webhook in Meta Dashboard

1. Go to **WhatsApp** > **Configuration**
2. Click **Edit** next to Webhook
3. Enter your webhook URL:
   - **Callback URL**: `https://your-domain.com/api/webhooks/whatsapp`
   - **Verify Token**: The custom token you created (`WHATSAPP_WEBHOOK_VERIFY_TOKEN`)
4. Click **Verify and Save**

### Subscribe to Webhook Fields

After verification, subscribe to these webhook fields:
- **messages** - Receive incoming messages
- **message_template_status_update** - Template approval updates

## Step 6: Test the Integration

### Test Webhook Verification

```bash
curl "http://localhost:3000/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=YOUR_VERIFY_TOKEN&hub.challenge=test"
```

You should receive the challenge string back.

### Test Sending a Message

Use the test phone number provided by Meta to send a test message:

```bash
curl -X POST http://localhost:3000/api/whatsapp/send \
  -H "Content-Type: application/json" \
  -d '{
    "to": "RECIPIENT_PHONE_NUMBER",
    "type": "text",
    "content": "Hello from Visibiz AI!"
  }'
```

**Note**: With the test phone number, you can only send messages to verified test recipients.

## Step 7: Create Message Templates

For business-initiated messages (outside the 24-hour window), you need approved templates.

1. Go to **WhatsApp** > **Message Templates**
2. Click **Create Template**
3. Fill in the template details:
   - **Name**: e.g., `hello_world`
   - **Category**: Choose appropriate category
   - **Language**: Select your language
   - **Body**: Your message content with optional variables

Example template:
```
Hello {{1}}, welcome to {{2}}! We're excited to have you.
```

4. Submit for approval (usually takes 24-48 hours)

## Production Deployment

### 1. Get a Permanent Phone Number

For production, you need to:
1. Purchase a dedicated phone number through Meta
2. Or migrate an existing WhatsApp Business number

### 2. Update Webhook URL

Update your webhook URL in Meta dashboard to your production URL:
```
https://your-production-domain.com/api/webhooks/whatsapp
```

### 3. Rate Limits

Be aware of WhatsApp API rate limits:
- **Conversation limits**: Based on your phone number quality rating
- **Message limits**: Start with 1,000 business-initiated conversations per day

### 4. Pricing

WhatsApp charges per conversation:
- **Business-initiated**: Higher cost
- **User-initiated**: Lower cost (within 24-hour window)

Check [Meta's pricing page](https://developers.facebook.com/docs/whatsapp/pricing) for current rates.

## Troubleshooting

### Webhook Verification Failed

- Ensure your verify token matches exactly
- Check that your server is accessible from the internet
- Verify the webhook URL is correct

### Message Sending Failed

- Check that the recipient phone number is in the correct format (no + sign)
- For test numbers, ensure the recipient is verified
- Verify your access token is valid and not expired

### Rate Limit Errors

- Check your phone number quality rating
- Reduce message sending frequency
- Contact Meta for rate limit increases

## API Reference

### Send Text Message

```typescript
POST /api/whatsapp/send
{
  "to": "22890123456",
  "type": "text",
  "content": "Hello!",
  "businessId": "uuid",
  "contactId": "uuid" // optional
}
```

### Send Template Message

```typescript
POST /api/whatsapp/send
{
  "to": "22890123456",
  "type": "template",
  "templateName": "hello_world",
  "languageCode": "en",
  "businessId": "uuid"
}
```

### Webhook Events

Incoming messages are posted to `/api/webhooks/whatsapp` with this structure:

```json
{
  "object": "whatsapp_business_account",
  "entry": [{
    "changes": [{
      "field": "messages",
      "value": {
        "messages": [{
          "from": "22890123456",
          "id": "wamid.xxx",
          "type": "text",
          "text": { "body": "Hello!" }
        }]
      }
    }]
  }]
}
```

## Resources

- [WhatsApp Business API Documentation](https://developers.facebook.com/docs/whatsapp/business-platform-api)
- [Meta Business Suite](https://business.facebook.com)
- [WhatsApp API Pricing](https://developers.facebook.com/docs/whatsapp/pricing)
- [Message Templates Guide](https://developers.facebook.com/docs/whatsapp/business-management-api/message-templates)
