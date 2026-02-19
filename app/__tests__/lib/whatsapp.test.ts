/**
 * Unit Tests for WhatsApp Service
 * 
 * Tests the core WhatsApp functions including:
 * - Configuration check
 * - Webhook verification
 * - Signature validation
 * - Message sending
 * - Payload parsing
 */

import {
  isWhatsAppConfigured,
  getWebhookVerifyToken,
  verifyWebhookChallenge,
  parseWebhookPayload,
  extractMessagesFromPayload,
  extractStatusUpdatesFromPayload,
  sendTextMessage,
  sendTemplateMessage,
  markMessageAsRead,
} from '@/lib/whatsapp'
import type { WhatsAppWebhookPayload } from '@/types/whatsapp'

// Mock fetch for API calls
const mockFetch = jest.fn()
global.fetch = mockFetch

// Helper to create valid webhook value
const createWebhookValue = (overrides = {}) => ({
  messaging_product: 'whatsapp' as const,
  metadata: {
    display_phone_number: '+228 90 00 00 00',
    phone_number_id: 'test-phone-id',
  },
  ...overrides,
})

describe('WhatsApp Service', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockFetch.mockReset()
  })

  describe('isWhatsAppConfigured', () => {
    it('should return true when all required env vars are set', () => {
      // Environment variables are set in jest.setup.ts
      expect(isWhatsAppConfigured()).toBe(true)
    })
  })

  describe('getWebhookVerifyToken', () => {
    it('should return the webhook verify token', () => {
      const token = getWebhookVerifyToken()
      expect(token).toBe('test-verify-token')
    })
  })

  describe('verifyWebhookChallenge', () => {
    it('should return challenge when verification succeeds', () => {
      const result = verifyWebhookChallenge('subscribe', 'test-verify-token', 'challenge-string')
      expect(result).toBe('challenge-string')
    })

    it('should return null for invalid mode', () => {
      const result = verifyWebhookChallenge('invalid', 'test-verify-token', 'challenge-string')
      expect(result).toBeNull()
    })

    it('should return null for null mode', () => {
      const result = verifyWebhookChallenge(null, 'test-verify-token', 'challenge-string')
      expect(result).toBeNull()
    })

    it('should return null for invalid token', () => {
      const result = verifyWebhookChallenge('subscribe', 'wrong-token', 'challenge-string')
      expect(result).toBeNull()
    })

    it('should return null for null token', () => {
      const result = verifyWebhookChallenge('subscribe', null, 'challenge-string')
      expect(result).toBeNull()
    })

    it('should return null for missing challenge', () => {
      const result = verifyWebhookChallenge('subscribe', 'test-verify-token', null)
      expect(result).toBeNull()
    })

    it('should return null for empty challenge', () => {
      const result = verifyWebhookChallenge('subscribe', 'test-verify-token', '')
      expect(result).toBeNull()
    })
  })

  describe('parseWebhookPayload', () => {
    it('should return null for null payload', () => {
      expect(parseWebhookPayload(null)).toBeNull()
    })

    it('should return null for non-object payload', () => {
      expect(parseWebhookPayload('string')).toBeNull()
      expect(parseWebhookPayload(123)).toBeNull()
    })

    it('should return null for invalid object type', () => {
      expect(parseWebhookPayload({ object: 'invalid' })).toBeNull()
    })

    it('should return null for missing entry array', () => {
      expect(parseWebhookPayload({ object: 'whatsapp_business_account' })).toBeNull()
      expect(parseWebhookPayload({ object: 'whatsapp_business_account', entry: null })).toBeNull()
      expect(parseWebhookPayload({ object: 'whatsapp_business_account', entry: [] })).toBeNull()
    })

    it('should parse valid webhook payload', () => {
      const payload: WhatsAppWebhookPayload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: 'entry-id',
            changes: [
              {
                field: 'messages',
                value: createWebhookValue({ messages: [] }),
              },
            ],
          },
        ],
      }

      const result = parseWebhookPayload(payload)
      expect(result).toEqual(payload)
    })
  })

  describe('extractMessagesFromPayload', () => {
    it('should return empty array for payload without messages', () => {
      const payload: WhatsAppWebhookPayload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: 'entry-id',
            changes: [
              {
                field: 'messages',
                value: createWebhookValue(),
              },
            ],
          },
        ],
      }

      const result = extractMessagesFromPayload(payload)
      expect(result).toEqual([])
    })

    it('should extract messages with contacts', () => {
      const payload: WhatsAppWebhookPayload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: 'entry-id',
            changes: [
              {
                field: 'messages',
                value: createWebhookValue({
                  contacts: [
                    {
                      wa_id: '22890000000',
                      profile: { name: 'John Doe' },
                    },
                  ],
                  messages: [
                    {
                      from: '22890000000',
                      id: 'wamid.123',
                      timestamp: '1700000000',
                      type: 'text',
                      text: { body: 'Hello!' },
                    },
                  ],
                }),
              },
            ],
          },
        ],
      }

      const result = extractMessagesFromPayload(payload)
      expect(result.length).toBe(1)
      expect(result[0].message.id).toBe('wamid.123')
      expect(result[0].contact?.profile?.name).toBe('John Doe')
    })

    it('should handle multiple messages', () => {
      const payload: WhatsAppWebhookPayload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: 'entry-id',
            changes: [
              {
                field: 'messages',
                value: createWebhookValue({
                  messages: [
                    {
                      from: '22890000001',
                      id: 'wamid.1',
                      timestamp: '1700000001',
                      type: 'text',
                      text: { body: 'Message 1' },
                    },
                    {
                      from: '22890000002',
                      id: 'wamid.2',
                      timestamp: '1700000002',
                      type: 'text',
                      text: { body: 'Message 2' },
                    },
                  ],
                }),
              },
            ],
          },
        ],
      }

      const result = extractMessagesFromPayload(payload)
      expect(result.length).toBe(2)
    })

    it('should skip non-message fields', () => {
      const payload = {
        object: 'whatsapp_business_account' as const,
        entry: [
          {
            id: 'entry-id',
            changes: [
              {
                field: 'message_template_status_update' as const,
                value: createWebhookValue({
                  messages: [
                    {
                      from: '22890000000',
                      id: 'wamid.123',
                      timestamp: '1700000000',
                      type: 'text',
                      text: { body: 'Hello!' },
                    },
                  ],
                }),
              },
            ],
          },
        ],
      }

      const result = extractMessagesFromPayload(payload)
      expect(result.length).toBe(0)
    })
  })

  describe('extractStatusUpdatesFromPayload', () => {
    it('should return empty array for payload without statuses', () => {
      const payload: WhatsAppWebhookPayload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: 'entry-id',
            changes: [
              {
                field: 'messages',
                value: createWebhookValue(),
              },
            ],
          },
        ],
      }

      const result = extractStatusUpdatesFromPayload(payload)
      expect(result).toEqual([])
    })

    it('should extract status updates', () => {
      const payload: WhatsAppWebhookPayload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: 'entry-id',
            changes: [
              {
                field: 'messages',
                value: createWebhookValue({
                  statuses: [
                    {
                      id: 'wamid.123',
                      status: 'delivered',
                      recipient_id: '22890000000',
                      timestamp: '1700000000',
                    },
                    {
                      id: 'wamid.456',
                      status: 'read',
                      recipient_id: '22890000001',
                      timestamp: '1700000001',
                    },
                  ],
                }),
              },
            ],
          },
        ],
      }

      const result = extractStatusUpdatesFromPayload(payload)
      expect(result.length).toBe(2)
      expect(result[0].status).toBe('delivered')
      expect(result[0].messageId).toBe('wamid.123')
      expect(result[1].status).toBe('read')
    })
  })

  describe('sendTextMessage', () => {
    it('should send text message successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          messaging_product: 'whatsapp',
          contacts: [{ input: '22890000000', wa_id: '22890000000' }],
          messages: [{ id: 'wamid.sent123' }],
        }),
      })

      const result = await sendTextMessage('22890000000', 'Hello World!')

      expect(result.success).toBe(true)
      expect(result.messageId).toBe('wamid.sent123')
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/messages'),
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer test-whatsapp-token',
          }),
        })
      )
    })

    it('should return error when API fails', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({
          error: { message: 'Invalid phone number' },
        }),
      })

      const result = await sendTextMessage('invalid', 'Hello!')

      expect(result.success).toBe(false)
      expect(result.error).toBe('Invalid phone number')
    })

    it('should handle network errors', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'))

      const result = await sendTextMessage('22890000000', 'Hello!')

      expect(result.success).toBe(false)
      expect(result.error).toBe('Failed to send message')
    })

    it('should include preview_url when specified', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          messaging_product: 'whatsapp',
          messages: [{ id: 'wamid.123' }],
        }),
      })

      await sendTextMessage('22890000000', 'Check this: https://example.com', true)

      const callArgs = mockFetch.mock.calls[0]
      const body = JSON.parse(callArgs[1].body)
      expect(body.text.preview_url).toBe(true)
    })
  })

  describe('sendTemplateMessage', () => {
    it('should send template message successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          messaging_product: 'whatsapp',
          messages: [{ id: 'wamid.template123' }],
        }),
      })

      const result = await sendTemplateMessage('22890000000', 'hello_template', 'fr')

      expect(result.success).toBe(true)
      expect(result.messageId).toBe('wamid.template123')

      const callArgs = mockFetch.mock.calls[0]
      const body = JSON.parse(callArgs[1].body)
      expect(body.type).toBe('template')
      expect(body.template.name).toBe('hello_template')
      expect(body.template.language.code).toBe('fr')
    })

    it('should use default language code', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          messaging_product: 'whatsapp',
          messages: [{ id: 'wamid.123' }],
        }),
      })

      await sendTemplateMessage('22890000000', 'template')

      const callArgs = mockFetch.mock.calls[0]
      const body = JSON.parse(callArgs[1].body)
      expect(body.template.language.code).toBe('en')
    })

    it('should include components when provided', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          messaging_product: 'whatsapp',
          messages: [{ id: 'wamid.123' }],
        }),
      })

      const components = [
        {
          type: 'body' as const,
          parameters: [
            { type: 'text' as const, text: 'John' },
          ],
        },
      ]

      await sendTemplateMessage('22890000000', 'template', 'en', components)

      const callArgs = mockFetch.mock.calls[0]
      const body = JSON.parse(callArgs[1].body)
      expect(body.template.components).toEqual(components)
    })

    it('should return error when API fails', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({
          error: { message: 'Template not found' },
        }),
      })

      const result = await sendTemplateMessage('22890000000', 'invalid_template')

      expect(result.success).toBe(false)
      expect(result.error).toBe('Template not found')
    })
  })

  describe('markMessageAsRead', () => {
    it('should mark message as read successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      })

      const result = await markMessageAsRead('wamid.123')

      expect(result.success).toBe(true)

      const callArgs = mockFetch.mock.calls[0]
      const body = JSON.parse(callArgs[1].body)
      expect(body.status).toBe('read')
      expect(body.message_id).toBe('wamid.123')
    })

    it('should return error when API fails', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({
          error: { message: 'Message not found' },
        }),
      })

      const result = await markMessageAsRead('invalid_id')

      expect(result.success).toBe(false)
      expect(result.error).toBe('Message not found')
    })

    it('should handle network errors', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'))

      const result = await markMessageAsRead('wamid.123')

      expect(result.success).toBe(false)
      expect(result.error).toBe('Failed to mark message as read')
    })
  })
})
