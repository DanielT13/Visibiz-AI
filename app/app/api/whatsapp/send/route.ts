/**
 * WhatsApp Send Message API Endpoint
 * 
 * This endpoint allows authenticated users to send WhatsApp messages
 * through the WhatsApp Business API.
 * 
 * @requires Authentication - User must be logged in
 * @requires Business - User must have an active business
 */

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import {
  sendTextMessage,
  sendTemplateMessage,
  formatPhoneNumber,
  isWhatsAppConfigured,
} from '@/lib/whatsapp'

/**
 * POST /api/whatsapp/send
 * 
 * Send a WhatsApp message to a contact
 * 
 * Request body:
 * {
 *   "to": "22890123456",        // Phone number (with country code)
 *   "type": "text",             // Message type: text, template
 *   "content": "Hello!",        // For text messages
 *   "templateName": "hello",    // For template messages
 *   "languageCode": "en",       // For template messages
 *   "contactId": "uuid"         // Optional: Link to contact record
 * }
 */
export async function POST(request: NextRequest) {
  try {
    // Check if WhatsApp is configured
    if (!isWhatsAppConfigured()) {
      return NextResponse.json(
        { error: 'WhatsApp integration not configured' },
        { status: 503 }
      )
    }

    // Authenticate the user
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll()
          },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              )
            } catch {
              // Cookie already set
            }
          },
        },
      }
    )

    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Parse request body
    const body = await request.json()
    const { to, type, content, templateName, languageCode, contactId, businessId } = body

    // Validate required fields
    if (!to) {
      return NextResponse.json(
        { error: 'Recipient phone number is required' },
        { status: 400 }
      )
    }

    if (!type) {
      return NextResponse.json(
        { error: 'Message type is required' },
        { status: 400 }
      )
    }

    // Format phone number
    const formattedPhone = formatPhoneNumber(to)

    // Send message based on type
    let result

    switch (type) {
      case 'text':
        if (!content) {
          return NextResponse.json(
            { error: 'Message content is required for text messages' },
            { status: 400 }
          )
        }
        result = await sendTextMessage(formattedPhone, content)
        break

      case 'template':
        if (!templateName) {
          return NextResponse.json(
            { error: 'Template name is required for template messages' },
            { status: 400 }
          )
        }
        result = await sendTemplateMessage(formattedPhone, templateName, languageCode || 'en')
        break

      default:
        return NextResponse.json(
          { error: `Unsupported message type: ${type}` },
          { status: 400 }
        )
    }

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Failed to send message' },
        { status: 500 }
      )
    }

    let messageStored = false

    // Store the message in the database
    if (businessId && contactId) {
      try {
        const { error: dbError } = await supabase
          .from('messages')
          .insert({
            business_id: businessId,
            contact_id: contactId || null,
            platform: 'whatsapp',
            direction: 'outbound',
            message_type: type,
            content: content || `Template: ${templateName}`,
            status: 'sent',
            external_message_id: result.messageId,
            sent_at: new Date().toISOString(),
          })

        if (dbError) {
          console.error('[WhatsApp Send] Error storing message:', dbError)
        } else {
          messageStored = true
        }
      } catch (dbError) {
        console.error('[WhatsApp Send] Database error:', dbError)
      }
    }

    // Update daily stats
    if (businessId) {
      try {
        const today = new Date().toISOString().split('T')[0]
        
        // Try to update existing stats
        const { data: existingStats } = await supabase
          .from('daily_stats')
          .select('messages_sent')
          .eq('business_id', businessId)
          .eq('stats_date', today)
          .eq('platform', 'whatsapp')
          .single()

        if (existingStats) {
          await supabase
            .from('daily_stats')
            .update({
              messages_sent: (existingStats.messages_sent || 0) + 1,
            })
            .eq('business_id', businessId)
            .eq('stats_date', today)
            .eq('platform', 'whatsapp')
        } else {
          await supabase
            .from('daily_stats')
            .insert({
              business_id: businessId,
              stats_date: today,
              platform: 'whatsapp',
              messages_sent: 1,
            })
        }
      } catch (statsError) {
        console.error('[WhatsApp Send] Error updating stats:', statsError)
      }
    }

    return NextResponse.json({
      success: true,
      messageId: result.messageId,
      stored: messageStored,
    })
  } catch (error) {
    console.error('[WhatsApp Send] Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

/**
 * GET /api/whatsapp/send
 * 
 * Check WhatsApp configuration status
 */
export async function GET() {
  return NextResponse.json({
    configured: isWhatsAppConfigured(),
    message: isWhatsAppConfigured() 
      ? 'WhatsApp integration is configured' 
      : 'WhatsApp integration is not configured. Please add environment variables.',
  })
}
