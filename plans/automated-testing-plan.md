# Automated Testing Plan for Visibiz AI

## Executive Summary

This document outlines a comprehensive automated testing strategy for the Visibiz AI application. The goal is to establish a robust testing foundation that ensures code quality, prevents regressions, and enables confident deployments.

---

## 1. Testing Strategy Overview

### Testing Pyramid

```mermaid
graph TB
    subgraph E2E Tests
        E2E[End-to-End Tests - Playwright]
    end
    
    subgraph Integration Tests
        API[API Route Tests]
        DB[Database Integration]
        EXT[External Services]
    end
    
    subgraph Unit Tests
        LIB[Library Functions]
        COMP[Component Tests]
        HOOK[Custom Hooks]
        UTIL[Utility Functions]
    end
    
    E2E --> API
    E2E --> DB
    API --> LIB
    DB --> LIB
    EXT --> LIB
    LIB --> UTIL
    COMP --> HOOK
```

### Coverage Goals

| Test Type | Target Coverage | Priority |
|-----------|-----------------|----------|
| Unit Tests | 80% | High |
| Integration Tests | 70% | High |
| E2E Tests | Critical paths | Medium |

---

## 2. Testing Tools & Setup

### Required Dependencies

```json
{
  "devDependencies": {
    "@testing-library/react": "^14.0.0",
    "@testing-library/jest-dom": "^6.0.0",
    "@testing-library/user-event": "^14.0.0",
    "@types/jest": "^29.0.0",
    "jest": "^29.7.0",
    "jest-environment-jsdom": "^29.7.0",
    "ts-jest": "^29.0.0",
    "@playwright/test": "^1.40.0",
    "msw": "^2.0.0",
    "@supabase/supabase-js": "^2.95.3"
  }
}
```

### Configuration Files to Create

#### [`jest.config.ts`](app/jest.config.ts)
```typescript
import type { Config } from 'jest'
import nextJest from 'next/jest'

const createJestConfig = nextJest({
  dir: './',
})

const config: Config = {
  coverageProvider: 'v8',
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
  },
  collectCoverageFrom: [
    'lib/**/*.{ts,tsx}',
    'app/api/**/*.{ts,tsx}',
    'components/**/*.{ts,tsx}',
    '!**/*.d.ts',
    '!**/node_modules/**',
  ],
  testPathIgnorePatterns: ['<rootDir>/node_modules/', '<rootDir>/.next/'],
}

export default createJestConfig(config)
```

#### [`jest.setup.ts`](app/jest.setup.ts)
```typescript
import '@testing-library/jest-dom'

// Mock environment variables
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co'
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key'
process.env.GEMINI_API_KEY = 'test-gemini-key'
```

#### [`playwright.config.ts`](app/playwright.config.ts)
```typescript
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:3000',
    trace: { onFirstRetry: 'on' },
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'Mobile Chrome', use: { ...devices['Pixel 5'] } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
})
```

---

## 3. Test Coverage Priorities

### Priority 1: Core Business Logic (Unit Tests)

#### [`lib/ai.ts`](app/lib/ai.ts) - AI Service
```typescript
// __tests__/lib/ai.test.ts
describe('AI Service', () => {
  describe('isAIConfigured', () => {
    it('returns true when GEMINI_API_KEY is set')
    it('returns false when GEMINI_API_KEY is not set')
  })
  
  describe('generateMarketingContent', () => {
    it('generates marketing content for valid input')
    it('handles rate limiting gracefully')
    it('falls back to alternative models on failure')
    it('returns error for invalid input')
  })
  
  describe('scoreContact', () => {
    it('calculates lead score based on engagement')
    it('handles missing contact data')
    it('returns score within valid range (0-100)')
  })
})
```

#### [`lib/campaigns.ts`](app/lib/campaigns.ts) - Campaign Service
```typescript
// __tests__/lib/campaigns.test.ts
describe('Campaign Service', () => {
  describe('normalizeDeliveryStatus', () => {
    it('normalizes valid status strings')
    it('returns null for invalid status')
  })
  
  describe('shouldApplyStatusTransition', () => {
    it('allows upgrading from pending to sent')
    it('allows upgrading from sent to delivered')
    it('allows upgrading from delivered to read')
    it('prevents downgrading from read to delivered')
    it('allows recovery from failed to sent')
  })
  
  describe('buildCampaignMessageStatusUpdate', () => {
    it('sets sent_at for sent status')
    it('sets delivered_at for delivered status')
    it('sets read_at for read status')
    it('sets failed_at for failed status')
  })
})
```

#### [`lib/bulk-sending.ts`](app/lib/bulk-sending.ts) - Bulk Sending
```typescript
// __tests__/lib/bulk-sending.test.ts
describe('Bulk Sending Service', () => {
  describe('startBulkSendJob', () => {
    it('creates a new job for valid campaign')
    it('returns error if campaign not found')
    it('returns error if job already exists')
    it('filters contacts by segment')
    it('filters contacts by tags')
  })
  
  describe('processBulkSendJob', () => {
    it('respects rate limits')
    it('handles failed messages gracefully')
    it('updates progress in real-time')
    it('marks job as completed when done')
  })
})
```

#### [`lib/whatsapp.ts`](app/lib/whatsapp.ts) - WhatsApp Service
```typescript
// __tests__/lib/whatsapp.test.ts
describe('WhatsApp Service', () => {
  describe('verifyWebhookChallenge', () => {
    it('returns challenge for valid token')
    it('returns null for invalid token')
    it('returns null for invalid mode')
  })
  
  describe('validateWebhookSignature', () => {
    it('validates correct signature')
    it('rejects invalid signature')
    it('skips validation if app secret not configured')
  })
  
  describe('sendTextMessage', () => {
    it('sends text message successfully')
    it('handles API errors')
    it('includes correct headers')
  })
})
```

### Priority 2: API Routes (Integration Tests)

#### [`app/api/campaigns/route.ts`](app/app/api/campaigns/route.ts)
```typescript
// __tests__/api/campaigns.test.ts
describe('Campaigns API', () => {
  describe('GET /api/campaigns', () => {
    it('returns campaigns for authenticated user')
    it('returns 401 for unauthenticated user')
    it('returns 400 if businessId missing')
    it('returns empty array if no campaigns')
  })
  
  describe('POST /api/campaigns', () => {
    it('creates campaign with valid data')
    it('validates required fields')
    it('validates message type enum')
    it('requires templateName for template type')
    it('normalizes scheduled date format')
  })
})
```

#### [`app/api/templates/route.ts`](app/app/api/templates/route.ts)
```typescript
// __tests__/api/templates.test.ts
describe('Templates API', () => {
  describe('GET /api/templates', () => {
    it('returns templates for business')
    it('includes default templates')
  })
  
  describe('POST /api/templates', () => {
    it('creates template with valid data')
    it('validates template name uniqueness')
  })
})
```

#### [`app/api/ai/generate-marketing/route.ts`](app/app/api/ai/generate-marketing/route.ts)
```typescript
// __tests__/api/ai/generate-marketing.test.ts
describe('AI Marketing API', () => {
  it('generates marketing content')
  it('returns 401 for unauthenticated user')
  it('handles AI service errors gracefully')
  it('validates input parameters')
})
```

### Priority 3: React Components (Component Tests)

#### [`components/auth/LoginForm.tsx`](app/components/auth/LoginForm.tsx)
```typescript
// __tests__/components/auth/LoginForm.test.tsx
describe('LoginForm', () => {
  it('renders email and password inputs')
  it('shows validation errors for empty fields')
  it('shows error for invalid email format')
  it('submits form with valid credentials')
  it('shows loading state during submission')
  it('displays API error messages')
  it('navigates to forgot password page')
})
```

#### [`components/campaigns/TemplateSelector.tsx`](app/components/campaigns/TemplateSelector.tsx)
```typescript
// __tests__/components/campaigns/TemplateSelector.test.tsx
describe('TemplateSelector', () => {
  it('renders list of templates')
  it('filters templates by search query')
  it('selects template on click')
  it('shows selected template preview')
  it('handles empty template list')
})
```

#### [`components/contacts/ContactModal.tsx`](app/components/contacts/ContactModal.tsx)
```typescript
// __tests__/components/contacts/ContactModal.test.tsx
describe('ContactModal', () => {
  it('renders create mode correctly')
  it('renders edit mode with pre-filled data')
  it('validates required fields')
  it('handles tag selection')
  it('handles segment selection')
  it('submits form successfully')
  it('closes modal on cancel')
})
```

### Priority 4: E2E Tests (Critical User Flows)

#### Authentication Flow
```typescript
// e2e/auth.spec.ts
describe('Authentication', () => {
  it('allows user to register', async () => {
    await page.goto('/register')
    await page.fill('[name="email"]', 'test@example.com')
    await page.fill('[name="password"]', 'password123')
    await page.click('button[type="submit"]')
    await expect(page).toHaveURL('/dashboard')
  })
  
  it('allows user to login', async () => {
    await page.goto('/login')
    await page.fill('[name="email"]', 'existing@example.com')
    await page.fill('[name="password"]', 'password123')
    await page.click('button[type="submit"]')
    await expect(page).toHaveURL('/dashboard')
  })
  
  it('shows error for invalid credentials', async () => {
    await page.goto('/login')
    await page.fill('[name="email"]', 'wrong@example.com')
    await page.fill('[name="password"]', 'wrongpassword')
    await page.click('button[type="submit"]')
    await expect(page.locator('.error-message')).toBeVisible()
  })
})
```

#### Campaign Creation Flow
```typescript
// e2e/campaigns.spec.ts
describe('Campaign Management', () => {
  it('creates and sends a campaign', async () => {
    // Login first
    await page.goto('/login')
    await loginAsExistingUser(page)
    
    // Navigate to campaigns
    await page.goto('/dashboard/campaigns')
    await page.click('text=Nouvelle campagne')
    
    // Fill campaign form
    await page.fill('[name="name"]', 'Test Campaign')
    await page.fill('[name="messageContent"]', 'Hello {{name}}!')
    await page.selectOption('[name="targetSegment"]', 'warm')
    await page.click('button[type="submit"]')
    
    // Verify campaign created
    await expect(page.locator('text=Test Campaign')).toBeVisible()
  })
})
```

#### Contact Management Flow
```typescript
// e2e/contacts.spec.ts
describe('Contact Management', () => {
  it('creates a new contact', async () => {
    await loginAsExistingUser(page)
    await page.goto('/dashboard/contacts')
    
    await page.click('text=Nouveau contact')
    await page.fill('[name="name"]', 'John Doe')
    await page.fill('[name="phone"]', '+228 90 00 00 00')
    await page.selectOption('[name="segment"]', 'warm')
    await page.click('button[type="submit"]')
    
    await expect(page.locator('text=John Doe')).toBeVisible()
  })
})
```

---

## 4. Mocking Strategy

### Supabase Mock
```typescript
// __mocks__/supabase.ts
import { createClient } from '@supabase/supabase-js'

const mockSupabase = {
  auth: {
    getUser: jest.fn(),
    signInWithPassword: jest.fn(),
    signUp: jest.fn(),
    signOut: jest.fn(),
    resetPasswordForEmail: jest.fn(),
  },
  from: jest.fn(() => ({
    select: jest.fn().mockReturnThis(),
    insert: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    delete: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    single: jest.fn(),
    order: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
  })),
  channel: jest.fn(),
}

jest.mock('@/lib/supabase', () => ({
  createClient: () => mockSupabase,
}))

export { mockSupabase }
```

### WhatsApp API Mock
```typescript
// __mocks__/whatsapp.ts
export const sendTextMessage = jest.fn().mockResolvedValue({
  success: true,
  messageId: 'test-message-id',
})

export const verifyWebhookChallenge = jest.fn()
export const validateWebhookSignature = jest.fn().mockResolvedValue(true)
```

### Gemini AI Mock
```typescript
// __mocks__/ai.ts
export const generateMarketingContent = jest.fn().mockResolvedValue({
  success: true,
  content: 'Generated marketing content',
})

export const scoreContact = jest.fn().mockResolvedValue({
  success: true,
  score: 75,
  reasoning: 'High engagement contact',
})
```

### MSW for API Mocking
```typescript
// __tests__/mocks/handlers.ts
import { http, HttpResponse } from 'msw'

export const handlers = [
  http.post('https://generativelanguage.googleapis.com/*', () => {
    return HttpResponse.json({
      candidates: [{
        content: { parts: [{ text: 'AI generated response' }] }
      }]
    })
  }),
  
  http.post('https://graph.facebook.com/v18.0/*', () => {
    return HttpResponse.json({
      messages: [{ id: 'wamid.test123' }]
    })
  }),
]
```

---

## 5. Test File Structure

```
app/
├── __tests__/
│   ├── lib/
│   │   ├── ai.test.ts
│   │   ├── campaigns.test.ts
│   │   ├── bulk-sending.test.ts
│   │   ├── whatsapp.test.ts
│   │   └── scheduled-messages.test.ts
│   ├── api/
│   │   ├── campaigns.test.ts
│   │   ├── templates.test.ts
│   │   ├── contacts.test.ts
│   │   └── ai/
│   │       ├── generate-marketing.test.ts
│   │       └── score-contact.test.ts
│   ├── components/
│   │   ├── auth/
│   │   │   ├── LoginForm.test.tsx
│   │   │   └── RegisterForm.test.tsx
│   │   ├── campaigns/
│   │   │   ├── TemplateSelector.test.tsx
│   │   │   └── SendProgress.test.tsx
│   │   └── contacts/
│   │       └── ContactModal.test.tsx
│   └── mocks/
│       ├── supabase.ts
│       ├── whatsapp.ts
│       └── handlers.ts
├── e2e/
│   ├── auth.spec.ts
│   ├── campaigns.spec.ts
│   ├── contacts.spec.ts
│   └── dashboard.spec.ts
├── jest.config.ts
├── jest.setup.ts
└── playwright.config.ts
```

---

## 6. NPM Scripts

Add to [`package.json`](app/package.json):
```json
{
  "scripts": {
    "test": "jest",
    "test:watch": "jest --watch",
    "test:coverage": "jest --coverage",
    "test:e2e": "playwright test",
    "test:e2e:ui": "playwright test --ui",
    "test:all": "npm run test:coverage && npm run test:e2e"
  }
}
```

---

## 7. CI/CD Integration

### GitHub Actions Workflow
```yaml
# .github/workflows/test.yml
name: Tests

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: app/package-lock.json
      
      - name: Install dependencies
        working-directory: ./app
        run: npm ci
      
      - name: Run unit tests
        working-directory: ./app
        run: npm run test:coverage
      
      - name: Upload coverage
        uses: codecov/codecov-action@v3
        with:
          directory: ./app/coverage

  e2e-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      
      - name: Install dependencies
        working-directory: ./app
        run: npm ci
      
      - name: Install Playwright
        working-directory: ./app
        run: npx playwright install --with-deps
      
      - name: Run E2E tests
        working-directory: ./app
        run: npm run test:e2e
      
      - name: Upload test results
        uses: actions/upload-artifact@v4
        if: always()
        with:
          name: playwright-report
          path: ./app/playwright-report/
```

---

## 8. Implementation Phases

### Phase 1: Foundation
- [ ] Install testing dependencies
- [ ] Create Jest configuration
- [ ] Create Playwright configuration
- [ ] Set up mock infrastructure
- [ ] Add npm scripts

### Phase 2: Unit Tests
- [ ] Test `lib/ai.ts` functions
- [ ] Test `lib/campaigns.ts` functions
- [ ] Test `lib/bulk-sending.ts` functions
- [ ] Test `lib/whatsapp.ts` functions
- [ ] Test utility functions

### Phase 3: Component Tests
- [ ] Test auth components
- [ ] Test campaign components
- [ ] Test contact components
- [ ] Test dashboard components

### Phase 4: API Tests
- [ ] Test campaigns API
- [ ] Test templates API
- [ ] Test AI endpoints
- [ ] Test WhatsApp webhook

### Phase 5: E2E Tests
- [ ] Test authentication flow
- [ ] Test campaign creation flow
- [ ] Test contact management flow
- [ ] Test dashboard navigation

### Phase 6: CI/CD
- [ ] Set up GitHub Actions
- [ ] Configure coverage reporting
- [ ] Add status badges to README

---

## 9. Best Practices

### Test Naming Convention
```typescript
// Pattern: should_expectedBehavior_when_condition
it('should return null when token is invalid', () => {})
it('should create campaign when data is valid', () => {})
```

### Test Structure (AAA Pattern)
```typescript
it('should calculate lead score correctly', () => {
  // Arrange
  const contact = { engagement: 0.8, purchases: 2 }
  
  // Act
  const score = calculateLeadScore(contact)
  
  // Assert
  expect(score).toBeGreaterThan(50)
  expect(score).toBeLessThanOrEqual(100)
})
```

### Test Isolation
```typescript
beforeEach(() => {
  jest.clearAllMocks()
})

afterEach(() => {
  jest.restoreAllMocks()
})
```

### Descriptive Assertions
```typescript
// ❌ Vague
expect(result).toBeTruthy()

// ✅ Specific
expect(result.success).toBe(true)
expect(result.campaign).toBeDefined()
expect(result.campaign.name).toBe('Test Campaign')
```

---

## 10. Coverage Targets by Module

| Module | Current | Target | Priority |
|--------|---------|--------|----------|
| `lib/ai.ts` | 0% | 85% | High |
| `lib/campaigns.ts` | 0% | 90% | High |
| `lib/bulk-sending.ts` | 0% | 90% | High |
| `lib/whatsapp.ts` | 0% | 85% | High |
| `lib/scheduled-messages.ts` | 0% | 80% | Medium |
| `app/api/` | 0% | 75% | Medium |
| `components/` | 0% | 70% | Medium |

---

## 11. Success Metrics

1. **Code Coverage**: Achieve 80% overall coverage
2. **Test Reliability**: Less than 1% flaky tests
3. **CI Pipeline**: All tests pass in under 5 minutes
4. **Regression Prevention**: Zero critical bugs reaching production

---

*Testing Plan Version: 1.0*
*Created: February 18, 2026*
