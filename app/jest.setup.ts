import '@testing-library/jest-dom'

// Mock environment variables for tests
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test-project.supabase.co'
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key-mocked-for-testing'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key-mocked-for-testing'
process.env.GEMINI_API_KEY = 'test-gemini-api-key'
process.env.GEMINI_MODEL = 'gemini-2.0-flash'
process.env.WHATSAPP_ACCESS_TOKEN = 'test-whatsapp-token'
process.env.WHATSAPP_PHONE_NUMBER_ID = 'test-phone-id'
process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN = 'test-verify-token'
process.env.WHATSAPP_APP_SECRET = 'test-app-secret'
process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'

// Mock Next.js router
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    forward: jest.fn(),
    refresh: jest.fn(),
    prefetch: jest.fn(),
  }),
  usePathname: () => '/test-path',
  useSearchParams: () => new URLSearchParams(),
  redirect: jest.fn(),
}))

// Mock next/headers
jest.mock('next/headers', () => ({
  cookies: () => Promise.resolve({
    getAll: () => [],
    set: jest.fn(),
    get: () => null,
  }),
}))

// Mock ResizeObserver
global.ResizeObserver = jest.fn().mockImplementation(() => ({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn(),
}))

// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
})

// Suppress console errors during tests (optional)
const originalError = console.error
beforeAll(() => {
  console.error = (...args: unknown[]) => {
    if (
      typeof args[0] === 'string' &&
      (args[0].includes('Warning: ReactDOM.render') ||
        args[0].includes('Not implemented: HTMLFormElement.prototype.submit') ||
        args[0].includes('act(...)'))
    ) {
      return
    }
    originalError.call(console, ...args)
  }
})

afterAll(() => {
  console.error = originalError
})
