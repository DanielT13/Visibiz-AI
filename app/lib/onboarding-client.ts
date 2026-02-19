import type { OnboardingNextStep } from '@/types/onboarding'

export const ONBOARDING_REFRESH_EVENT = 'onboarding:refresh'
const SUPABASE_UNREACHABLE_COOLDOWN_MS = 30_000

let onboardingFetchBlockedUntil = 0

function isCurrentlyBlocked(): boolean {
  return Date.now() < onboardingFetchBlockedUntil
}

function blockOnboardingFetchesTemporarily() {
  onboardingFetchBlockedUntil = Date.now() + SUPABASE_UNREACHABLE_COOLDOWN_MS
}

function isOnboardingNextStep(value: unknown): value is OnboardingNextStep {
  if (!value || typeof value !== 'object') return false

  const candidate = value as Partial<OnboardingNextStep>
  return (
    typeof candidate.action === 'string' &&
    typeof candidate.route === 'string' &&
    typeof candidate.message === 'string' &&
    Array.isArray(candidate.checklist)
  )
}

export async function fetchOnboardingNextStep(signal?: AbortSignal): Promise<OnboardingNextStep | null> {
  if (isCurrentlyBlocked()) {
    return null
  }

  try {
    const response = await fetch('/api/onboarding/next-step', {
      cache: 'no-store',
      signal,
    })

    if (!response.ok) {
      if (response.status === 503) {
        try {
          const payload = await response.json() as { code?: string }
          if (payload?.code === 'supabase_unreachable') {
            blockOnboardingFetchesTemporarily()
          }
        } catch {
          // Ignore non-JSON error payloads.
        }
      }
      return null
    }

    const data: unknown = await response.json()
    if (!isOnboardingNextStep(data)) {
      return null
    }

    return data
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return null
    }

    blockOnboardingFetchesTemporarily()
    console.error('Error fetching onboarding next step:', error)
    return null
  }
}

export async function resolveOnboardingRoute(
  fallbackRoute = '/dashboard',
  signal?: AbortSignal
): Promise<string> {
  const nextStep = await fetchOnboardingNextStep(signal)
  if (nextStep?.route && nextStep.route.length > 0) {
    return nextStep.route
  }

  return fallbackRoute
}

export function triggerOnboardingRefresh() {
  if (typeof window === 'undefined') return

  window.dispatchEvent(new Event(ONBOARDING_REFRESH_EVENT))
}

export function subscribeOnboardingRefresh(handler: () => void) {
  if (typeof window === 'undefined') {
    return () => undefined
  }

  window.addEventListener(ONBOARDING_REFRESH_EVENT, handler)
  return () => window.removeEventListener(ONBOARDING_REFRESH_EVENT, handler)
}
