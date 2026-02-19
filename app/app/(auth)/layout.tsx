'use client'

import { useAuth } from '@/lib/auth-context'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { ReactNode } from 'react'
import { resolveOnboardingRoute } from '@/lib/onboarding-client'

export default function AuthLayout({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (loading || !user) {
      return undefined
    }

    // If user is logged in and trying to access auth pages, redirect to the next guided step.
    let cancelled = false
    const abortController = new AbortController()

    const resolveNextRoute = async () => {
      const nextRoute = await resolveOnboardingRoute('/dashboard', abortController.signal)
      if (!cancelled) {
        router.push(nextRoute)
      }
    }

    resolveNextRoute()

    return () => {
      cancelled = true
      abortController.abort()
    }
  }, [user, loading, router])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500">Chargement...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50 flex items-center justify-center py-12 px-4">
      {children}
    </div>
  )
}
