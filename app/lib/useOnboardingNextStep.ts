'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { OnboardingNextStep } from '@/types/onboarding'
import { fetchOnboardingNextStep, subscribeOnboardingRefresh } from '@/lib/onboarding-client'

interface UseOnboardingNextStepOptions {
  enabled: boolean
  refreshKey?: string
  hideReady?: boolean
}

function normalizeNextStep(
  nextStep: OnboardingNextStep | null,
  hideReady: boolean
): OnboardingNextStep | null {
  if (!nextStep) return null
  if (hideReady && nextStep.action === 'ready') return null
  return nextStep
}

export function useOnboardingNextStep({
  enabled,
  refreshKey,
  hideReady = true,
}: UseOnboardingNextStepOptions) {
  const [nextStep, setNextStep] = useState<OnboardingNextStep | null>(null)
  const [loading, setLoading] = useState(false)
  const isMountedRef = useRef(true)

  useEffect(() => {
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const refresh = useCallback(async () => {
    if (!enabled) {
      if (isMountedRef.current) {
        setNextStep(null)
        setLoading(false)
      }
      return null
    }

    if (isMountedRef.current) {
      setLoading(true)
    }

    const fetchedNextStep = await fetchOnboardingNextStep()
    const normalized = normalizeNextStep(fetchedNextStep, hideReady)

    if (isMountedRef.current) {
      setNextStep(normalized)
      setLoading(false)
    }

    return normalized
  }, [enabled, hideReady])

  useEffect(() => {
    void refresh()
  }, [refresh, refreshKey])

  useEffect(() => {
    if (!enabled) return
    return subscribeOnboardingRefresh(() => {
      void refresh()
    })
  }, [enabled, refresh])

  return {
    nextStep,
    loading,
    refresh,
  }
}
