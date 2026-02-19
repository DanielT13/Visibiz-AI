'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

interface NavItem {
  href: string
  label: string
  icon: React.ReactNode
}

interface BottomNavProps {
  items: NavItem[]
}

/**
 * Bottom navigation bar for mobile devices.
 * Provides quick access to primary sections of the app.
 * Only visible on mobile (md:hidden).
 */
export default function BottomNav({ items }: BottomNavProps) {
  const pathname = usePathname()

  return (
    <nav 
      className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-200 md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="flex justify-around items-center h-16 max-w-lg mx-auto">
        {items.map((item) => {
          const isActive = pathname === item.href || 
            (item.href !== '/dashboard' && pathname.startsWith(item.href))
          
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`
                flex flex-col items-center justify-center
                w-full h-full
                transition-colors
                ${isActive 
                  ? 'text-blue-600' 
                  : 'text-gray-500 hover:text-gray-700'}
              `}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="text-xl mb-1" aria-hidden="true">{item.icon}</span>
              <span className="text-xs font-medium">{item.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

/**
 * Default navigation items for the bottom nav.
 * Use these or provide custom items.
 */
export const DEFAULT_BOTTOM_NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Accueil', icon: '🏠' },
  { href: '/dashboard/contacts', label: 'Contacts', icon: '👥' },
  { href: '/dashboard/messages', label: 'Messages', icon: '💬' },
  { href: '/dashboard/campaigns', label: 'Campagnes', icon: '📢' },
  { href: '/dashboard/analytics', label: 'Stats', icon: '📊' },
]
