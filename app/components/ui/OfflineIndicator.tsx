'use client'

import { useState, useEffect } from 'react'

interface OfflineIndicatorProps {
  /** Position of the indicator on screen */
  position?: 'top' | 'bottom'
  /** Additional CSS classes */
  className?: string
}

/**
 * Offline indicator component that shows a banner when the user loses network connection.
 * Automatically detects online/offline status and shows/hides accordingly.
 * 
 * @example
 * // In layout.tsx
 * <OfflineIndicator position="top" />
 */
export default function OfflineIndicator({
  position = 'top',
  className = '',
}: OfflineIndicatorProps) {
  const [isOffline, setIsOffline] = useState(false)
  const [wasOffline, setWasOffline] = useState(false)
  const [showReconnected, setShowReconnected] = useState(false)

  useEffect(() => {
    // Check initial state
    setIsOffline(!navigator.onLine)

    const handleOnline = () => {
      setIsOffline(false)
      if (wasOffline) {
        // Show "reconnected" message briefly
        setShowReconnected(true)
        setTimeout(() => setShowReconnected(false), 3000)
      }
    }

    const handleOffline = () => {
      setIsOffline(true)
      setWasOffline(true)
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [wasOffline])

  // Show reconnected message
  if (showReconnected) {
    return (
      <div
        className={`
          fixed ${position === 'top' ? 'top-0' : 'bottom-0'} left-0 right-0 z-40
          bg-green-500 text-white text-center py-2 px-4
          flex items-center justify-center gap-2
          animate-fadeIn
          ${className}
        `.trim().replace(/\s+/g, ' ')}
        role="status"
        aria-live="polite"
      >
        <span aria-hidden="true">✓</span>
        <span className="text-sm font-medium">
          Connexion rétablie
        </span>
      </div>
    )
  }

  // Show offline message
  if (!isOffline) return null

  const positionClass = position === 'top' ? 'top-0' : 'bottom-0'

  return (
    <div
      className={`
        fixed ${positionClass} left-0 right-0 z-40
        bg-yellow-500 text-white text-center py-2 px-4
        flex items-center justify-center gap-2
        animate-fadeIn
        ${className}
      `.trim().replace(/\s+/g, ' ')}
      role="status"
      aria-live="polite"
    >
      <span aria-hidden="true">⚠️</span>
      <span className="text-sm">
        Vous êtes hors ligne. Les modifications seront synchronisées automatiquement.
      </span>
    </div>
  )
}

/**
 * Hook to check online status
 * @returns boolean indicating if the user is online
 */
export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  return isOnline
}
