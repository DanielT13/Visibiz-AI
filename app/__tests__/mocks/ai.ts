/**
 * AI Service Mock for Testing
 * 
 * This mock provides a complete mock implementation of the AI service
 * for use in unit and integration tests.
 */

// Mock responses
export const mockAIResponses = {
  marketingContent: {
    success: true,
    content: '🎉 Offre spéciale! Découvrez nos nouveaux produits avec 20% de réduction. Visitez notre boutique aujourd\'hui!',
    variations: [
      'Profitez de nos promotions exclusives! -20% sur tous les articles cette semaine.',
      'Ne manquez pas notre vente spéciale! Des prix imbattables vous attendent.',
    ],
  },
  replySuggestion: {
    success: true,
    suggestions: [
      'Merci pour votre intérêt! Nous avons bien reçu votre message et vous répondrons dans les plus brefs délais.',
      'Bonjour! Comment puis-je vous aider aujourd\'hui?',
      'Nous apprécions votre message. Un de nos conseillers vous contactera bientôt.',
    ],
  },
  contactScore: {
    success: true,
    score: 75,
    reasoning: 'Contact avec engagement élevé - a ouvert 3 messages et effectué 1 achat récent.',
    factors: {
      engagement: 0.8,
      recency: 0.7,
      purchases: 1,
      messageCount: 5,
    },
  },
  bulkScores: {
    success: true,
    results: [
      { contactId: 'contact-1', score: 85, segment: 'hot' },
      { contactId: 'contact-2', score: 60, segment: 'warm' },
      { contactId: 'contact-3', score: 25, segment: 'new' },
    ],
  },
  bestTimes: {
    success: true,
    times: [
      { day: 'monday', hour: 10, score: 0.9 },
      { day: 'wednesday', hour: 14, score: 0.85 },
      { day: 'friday', hour: 11, score: 0.8 },
    ],
  },
}

// Mock functions - using any to avoid TypeScript issues with jest.fn()
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const createMock = (returnValue?: any): any => jest.fn().mockReturnValue(returnValue)

// Core AI functions
export const isAIConfigured = createMock(true)

export const callGemini = createMock().mockResolvedValue({
  success: true,
  text: 'AI generated response',
})

// Marketing content generation
export const generateMarketingContent = createMock().mockResolvedValue(
  mockAIResponses.marketingContent
)

// Reply suggestions
export const suggestReply = createMock().mockResolvedValue(
  mockAIResponses.replySuggestion
)

// Contact scoring
export const scoreContact = createMock().mockResolvedValue(
  mockAIResponses.contactScore
)

export const scoreContactsBulk = createMock().mockResolvedValue(
  mockAIResponses.bulkScores
)

// Best times analysis
export const getBestSendTimes = createMock().mockResolvedValue(
  mockAIResponses.bestTimes
)

// Smart scheduling
export const smartSchedule = createMock().mockResolvedValue({
  success: true,
  scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // Tomorrow
  reasoning: 'Optimal time based on contact engagement patterns',
})

// Helper to reset all mocks
export const resetAIMocks = () => {
  isAIConfigured.mockClear()
  callGemini.mockClear()
  generateMarketingContent.mockClear()
  suggestReply.mockClear()
  scoreContact.mockClear()
  scoreContactsBulk.mockClear()
  getBestSendTimes.mockClear()
  smartSchedule.mockClear()
}

// Helper to set AI as not configured
export const setAINotConfigured = () => {
  isAIConfigured.mockReturnValue(false)
}

// Helper to set AI failure
export const setAIFailure = (error: string) => {
  callGemini.mockResolvedValue({ success: false, error })
  generateMarketingContent.mockResolvedValue({ success: false, error })
  suggestReply.mockResolvedValue({ success: false, error })
  scoreContact.mockResolvedValue({ success: false, error })
  scoreContactsBulk.mockResolvedValue({ success: false, error })
}

// Helper to set rate limit exceeded
export const setAIRateLimited = (retryAfterSeconds: number = 60) => {
  callGemini.mockResolvedValue({
    success: false,
    error: 'Rate limit exceeded',
    statusCode: 429,
    retryAfterSeconds,
  })
}

export default {
  isAIConfigured,
  callGemini,
  generateMarketingContent,
  suggestReply,
  scoreContact,
  scoreContactsBulk,
  getBestSendTimes,
  smartSchedule,
  resetAIMocks,
  setAINotConfigured,
  setAIFailure,
  setAIRateLimited,
  mockAIResponses,
}