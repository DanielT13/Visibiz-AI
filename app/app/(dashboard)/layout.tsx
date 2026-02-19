'use client'

import { useAuth } from '@/lib/auth-context'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, ReactNode, useState, useCallback } from 'react'
import Link from 'next/link'
import type { OnboardingAction } from '@/types/onboarding'
import { useOnboardingNextStep } from '@/lib/useOnboardingNextStep'
import { ToastProvider } from '@/lib/toast-context'
import ToastContainer from '@/components/ui/Toast'
import MobileDrawer from '@/components/layout/MobileDrawer'
import OfflineIndicator from '@/components/ui/OfflineIndicator'
import BottomNav, { DEFAULT_BOTTOM_NAV_ITEMS } from '@/components/ui/BottomNav'

function getPriorityActionLabel(action: OnboardingAction): string {
  switch (action) {
    case 'create_business':
      return 'Créer entreprise'
    case 'connect_whatsapp':
      return 'Connecter WhatsApp'
    case 'add_contacts':
      return 'Ajouter contacts'
    case 'create_template':
      return 'Créer template'
    default:
      return 'Continuer'
  }
}

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Tableau de bord', icon: '🏠' },
  { href: '/dashboard/contacts', label: 'Contacts', icon: '👥' },
  { href: '/dashboard/messages', label: 'Messages', icon: '💬' },
  { href: '/dashboard/campaigns', label: 'Campagnes', icon: '📢' },
  { href: '/dashboard/templates', label: 'Templates', icon: '📝' },
  { href: '/dashboard/analytics', label: 'Analytics', icon: '📊' },
]

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const { user, loading, signOut } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const onboardingRefreshKey = `${pathname}?${searchParams.toString()}`
  const { nextStep: mobileNextStep } = useOnboardingNextStep({
    enabled: !!user,
    refreshKey: onboardingRefreshKey,
    hideReady: true,
  })
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)

  const closeMobileDrawer = useCallback(() => {
    setMobileDrawerOpen(false)
  }, [])

  useEffect(() => {
    // Redirect to login if not authenticated
    if (!loading && !user) {
      router.push('/login')
    }
  }, [user, loading, router])

  const handleLogout = async () => {
    await signOut()
    router.push('/')
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <div className="h-8 w-32 bg-gray-200 rounded"></div>
          <p className="text-gray-500">Chargement...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return null
  }

  return (
    <ToastProvider>
      <div className="min-h-screen bg-gray-100">
        {/* Offline Indicator */}
        <OfflineIndicator position="top" />
        
        {/* Header Navigation */}
        <header className="bg-white shadow">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
            <div className="flex items-center gap-4 md:gap-8">
              {/* Mobile hamburger menu */}
              <button
                className="md:hidden p-2 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Ouvrir le menu"
              >
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>

              <Link href="/dashboard" className="text-xl md:text-2xl font-bold text-blue-600">
                Visibiz AI
              </Link>

              <nav className="hidden md:flex gap-6 lg:gap-8">
                {NAV_ITEMS.map((item) => {
                  const isActive = pathname === item.href
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`font-medium transition ${
                        isActive
                          ? 'text-blue-600'
                          : 'text-gray-600 hover:text-blue-600'
                      }`}
                      aria-current={isActive ? 'page' : undefined}
                    >
                      {item.label}
                    </Link>
                  )
                })}
              </nav>
            </div>

            <div className="flex items-center gap-2 md:gap-4">
              <Link
                href="/dashboard/profile"
                className="hidden sm:block text-sm md:text-base text-gray-600 hover:text-blue-600 transition truncate max-w-[120px] md:max-w-none"
              >
                {user.email}
              </Link>
              <button
                onClick={handleLogout}
                className="bg-red-500 text-white px-3 md:px-4 py-2 rounded-lg hover:bg-red-600 transition font-medium text-sm md:text-base"
              >
                Déconnexion
              </button>
            </div>
          </div>

          {mobileNextStep && (
            <div className="md:hidden border-t border-amber-100 bg-amber-50">
              <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
                <p className="text-xs text-amber-800 line-clamp-2">{mobileNextStep.message}</p>
                <Link
                  href={mobileNextStep.route}
                  className="shrink-0 rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600 transition-colors"
                >
                  {getPriorityActionLabel(mobileNextStep.action)}
                </Link>
              </div>
            </div>
          )}
        </header>

        {/* Main Content */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8">
          {children}
        </main>

        {/* Mobile Navigation Drawer */}
        <MobileDrawer
          open={mobileDrawerOpen}
          onClose={closeMobileDrawer}
          navItems={NAV_ITEMS}
          userEmail={user.email || undefined}
          onLogout={handleLogout}
        />

        {/* Bottom Navigation - Mobile Only */}
        <BottomNav items={DEFAULT_BOTTOM_NAV_ITEMS} />

        {/* Toast Notifications */}
        <ToastContainer />
      </div>
    </ToastProvider>
  )
}
