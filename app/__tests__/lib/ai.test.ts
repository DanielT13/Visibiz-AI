/**
 * Unit Tests for AI Service
 * 
 * Tests the core AI functions including:
 * - Configuration check
 * - Retry parsing
 * - Quota error detection
 * - Text normalization
 * - Fallback generation
 */

import {
  isAIConfigured,
  suggestReplies,
  generateMarketingMessage,
  scoreContact,
  type ReplySuggestion,
  type MarketingMessageResult,
  type LeadScoreResult,
} from '@/lib/ai'

// Mock fetch for API calls
const mockFetch = jest.fn()
global.fetch = mockFetch

describe('AI Service', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockFetch.mockReset()
  })

  describe('isAIConfigured', () => {
    it('should return true when GEMINI_API_KEY is set', () => {
      // The key is set in jest.setup.ts
      expect(isAIConfigured()).toBe(true)
    })
  })

  describe('suggestReplies', () => {
    const mockMessages = [
      { role: 'client' as const, content: 'Bonjour, avez-vous ce produit en stock?' },
      { role: 'business' as const, content: 'Oui, nous l\'avons disponible' },
    ]

    it('should return fallback suggestions when API fails with quota error', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({
          error: { message: 'Quota exceeded. Please retry in 60.0s' },
        }),
      })

      const result = await suggestReplies(mockMessages)

      expect(result.success).toBe(true)
      expect(result.fallbackUsed).toBe(true)
      expect(result.suggestions).toBeDefined()
      expect(result.suggestions?.length).toBe(3)
    })

    it('should return fallback suggestions when API returns invalid JSON', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{ text: 'This is not valid JSON' }],
            },
          }],
        }),
      })

      const result = await suggestReplies(mockMessages)

      expect(result.success).toBe(true)
      expect(result.fallbackUsed).toBe(true)
      expect(result.suggestions).toBeDefined()
      expect(result.suggestions?.length).toBe(3)
    })

    it('should return parsed suggestions when API returns valid response', async () => {
      const mockSuggestions: ReplySuggestion[] = [
        { text: 'Merci pour votre message. Nous vous répondons bientôt.', tone: 'professional' },
        { text: 'Salut! On vous répond tout de suite!', tone: 'friendly' },
        { text: 'Offre spéciale! Répondez maintenant!', tone: 'promotional' },
      ]

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{ text: JSON.stringify(mockSuggestions) }],
            },
          }],
        }),
      })

      const result = await suggestReplies(mockMessages)

      expect(result.success).toBe(true)
      expect(result.fallbackUsed).toBeUndefined()
      expect(result.suggestions).toEqual(mockSuggestions)
    })

    it('should handle business context in prompt', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{ text: '[]' }],
            },
          }],
        }),
      })

      await suggestReplies(mockMessages, { name: 'Ma Boutique', type: 'vêtements' })

      const callArgs = mockFetch.mock.calls[0]
      const body = JSON.parse(callArgs[1].body)
      expect(body.contents[0].parts[0].text).toContain('Ma Boutique')
      expect(body.contents[0].parts[0].text).toContain('vêtements')
    })
  })

  describe('generateMarketingMessage', () => {
    it('should return fallback when API fails with quota error', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({
          error: { message: 'Resource exhausted' },
        }),
      })

      const result = await generateMarketingMessage('Nouveaux chaussures sport', 'casual')

      expect(result.success).toBe(true)
      expect(result.fallbackUsed).toBe(true)
      expect(result.result).toBeDefined()
      expect(result.result?.message).toBeDefined()
      expect(result.result?.hashtags).toBeDefined()
      expect(result.result?.callToAction).toBeDefined()
    })

    it('should return parsed marketing message when API succeeds', async () => {
      const mockResult: MarketingMessageResult = {
        message: '🔥 Nouvelle collection de chaussures sport disponibles!',
        hashtags: ['chaussures', 'sport', 'togo'],
        callToAction: 'Commandez maintenant sur WhatsApp!',
      }

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{ text: JSON.stringify(mockResult) }],
            },
          }],
        }),
      })

      const result = await generateMarketingMessage('Chaussures sport', 'casual', 'jeunes sportifs')

      expect(result.success).toBe(true)
      expect(result.result).toEqual(mockResult)
    })

    it('should handle different tones', async () => {
      // The tone descriptions in the prompt (checking for key words that appear in the prompt)
      const toneKeywords = {
        casual: 'amical',
        professional: 'professionnel',
        urgent: 'urgent',
      }
      const tones = ['casual', 'professional', 'urgent'] as const

      for (const tone of tones) {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            candidates: [{
              content: {
                parts: [{ text: '{"message":"test","hashtags":[],"callToAction":"test"}' }],
              },
            }],
          }),
        })

        await generateMarketingMessage('Test product', tone)

        const callArgs = mockFetch.mock.calls[mockFetch.mock.calls.length - 1]
        const body = JSON.parse(callArgs[1].body)
        // Check for key words related to each tone in the prompt
        expect(body.contents[0].parts[0].text).toContain(toneKeywords[tone])
      }
    })
  })

  describe('scoreContact', () => {
    it('should return new score for empty message history', async () => {
      const result = await scoreContact([], 0)

      expect(result.success).toBe(true)
      expect(result.result?.score).toBe('new')
      expect(result.result?.confidence).toBe(100)
    })

    it('should return fallback score when API fails with quota error', async () => {
      const messages = [
        { direction: 'inbound', content: 'Je veux acheter ce produit', sent_at: '2026-02-18T10:00:00Z' },
      ]

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({
          error: { message: 'Quota exceeded' },
        }),
      })

      const result = await scoreContact(messages, 5)

      expect(result.success).toBe(true)
      expect(result.fallbackUsed).toBe(true)
      expect(result.result).toBeDefined()
    })

    it('should return parsed lead score when API succeeds', async () => {
      const mockResult: LeadScoreResult = {
        score: 'hot',
        confidence: 85,
        reason: 'Le client montre une intention d\'achat claire',
      }

      const messages = [
        { direction: 'inbound', content: 'Quel est le prix?', sent_at: '2026-02-18T10:00:00Z' },
        { direction: 'outbound', content: 'Le prix est 5000 FCFA', sent_at: '2026-02-18T10:05:00Z' },
        { direction: 'inbound', content: 'Je veux commander', sent_at: '2026-02-18T10:10:00Z' },
      ]

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{ text: JSON.stringify(mockResult) }],
            },
          }],
        }),
      })

      const result = await scoreContact(messages, 3)

      expect(result.success).toBe(true)
      expect(result.result).toEqual(mockResult)
    })

    it('should classify as inactive for old contacts', async () => {
      const messages = [
        { direction: 'inbound', content: 'Bonjour', sent_at: '2026-01-01T10:00:00Z' },
      ]

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({
          error: { message: 'Quota exceeded' },
        }),
      })

      const result = await scoreContact(messages, 60) // 60 days old

      expect(result.success).toBe(true)
      expect(result.result?.score).toBe('inactive')
    })

    it('should detect hot keywords in fallback', async () => {
      const messages = [
        { direction: 'inbound', content: 'Je veux commander ce produit. Quel est le prix?', sent_at: '2026-02-18T10:00:00Z' },
        { direction: 'inbound', content: 'Est-ce disponible pour livraison?', sent_at: '2026-02-18T10:05:00Z' },
      ]

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({
          error: { message: 'Quota exceeded' },
        }),
      })

      const result = await scoreContact(messages, 5)

      expect(result.success).toBe(true)
      expect(result.result?.score).toBe('hot')
    })
  })

  describe('Error handling', () => {
    it('should handle network errors gracefully', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'))

      const result = await suggestReplies([
        { role: 'client', content: 'Test' },
      ])

      expect(result.success).toBe(false)
      expect(result.error).toBeDefined()
    })

    it('should handle malformed API responses', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{
            content: {
              parts: [], // Empty parts
            },
          }],
        }),
      })

      const result = await suggestReplies([
        { role: 'client', content: 'Test' },
      ])

      // When no text is returned, the service returns success: false with "No response from AI" error
      expect(result.success).toBe(false)
      expect(result.error).toBe('No response from AI')
    })
  })
})
