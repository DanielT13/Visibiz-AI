/**
 * WhatsApp Service Mock for Testing
 * 
 * This mock provides a complete mock implementation of the WhatsApp service
 * for use in unit and integration tests.
 */

// Mock responses
export const mockWhatsAppResponses = {
  sendMessageSuccess: {
    messaging_product: 'whatsapp',
    contacts: [{ input: '+22890000000', wa_id: '22890000000' }],
    messages: [{ id: 'wamid.test123' }],
  },
  sendMessageError: {
    error: {
      message: 'Invalid phone number',
      type: 'OAuthException',
      code: 100,
    },
  },
  webhookChallenge: 'test-challenge-string',
}

// Mock functions - using any to avoid TypeScript issues with jest.fn()
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const createMock = (returnValue?: any): any => jest.fn().mockReturnValue(returnValue)

// Mock functions
export const isWhatsAppConfigured = createMock(true)
export const getWebhookVerifyToken = createMock('test-verify-token')

export const verifyWebhookChallenge = createMock().mockImplementation(
  (mode: string | null, token: string | null, challenge: string | null) => {
    if (mode !== 'subscribe') return null
    if (token !== 'test-verify-token') return null
    if (!challenge) return null
    return challenge
  }
)

export const validateWebhookSignature = createMock().mockResolvedValue(true)

export const sendTextMessage = createMock().mockResolvedValue({
  success: true,
  messageId: 'wamid.test123',
  response: mockWhatsAppResponses.sendMessageSuccess,
})

export const sendTemplateMessage = createMock().mockResolvedValue({
  success: true,
  messageId: 'wamid.template123',
  response: mockWhatsAppResponses.sendMessageSuccess,
})

export const sendImageMessage = createMock().mockResolvedValue({
  success: true,
  messageId: 'wamid.image123',
  response: mockWhatsAppResponses.sendMessageSuccess,
})

export const markMessageAsRead = createMock().mockResolvedValue({
  success: true,
})

export const getPhoneNumber = createMock().mockResolvedValue({
  success: true,
  phoneNumber: {
    display_phone_number: '+228 90 00 00 00',
    id: 'test-phone-id',
    quality_rating: 'HIGH',
  },
})

export const getBusinessProfile = createMock().mockResolvedValue({
  success: true,
  profile: {
    about: 'Test Business',
    email: 'test@business.com',
    websites: ['https://test-business.com'],
  },
})

// Helper to reset all mocks
export const resetWhatsAppMocks = () => {
  isWhatsAppConfigured.mockClear()
  getWebhookVerifyToken.mockClear()
  verifyWebhookChallenge.mockClear()
  validateWebhookSignature.mockClear()
  sendTextMessage.mockClear()
  sendTemplateMessage.mockClear()
  sendImageMessage.mockClear()
  markMessageAsRead.mockClear()
  getPhoneNumber.mockClear()
  getBusinessProfile.mockClear()
}

// Helper to set send message to fail
export const setSendMessageFailure = (error: string) => {
  sendTextMessage.mockResolvedValue({
    success: false,
    error,
  })
  sendTemplateMessage.mockResolvedValue({
    success: false,
    error,
  })
}

// Helper to set webhook verification to fail
export const setWebhookVerificationFailure = () => {
  verifyWebhookChallenge.mockReturnValue(null)
}

export default {
  isWhatsAppConfigured,
  getWebhookVerifyToken,
  verifyWebhookChallenge,
  validateWebhookSignature,
  sendTextMessage,
  sendTemplateMessage,
  sendImageMessage,
  markMessageAsRead,
  getPhoneNumber,
  getBusinessProfile,
  resetWhatsAppMocks,
  setSendMessageFailure,
  setWebhookVerificationFailure,
  mockWhatsAppResponses,
}