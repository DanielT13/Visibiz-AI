'use client'

import { useToast, ToastType } from '@/lib/toast-context'

const TOAST_STYLES: Record<ToastType, { container: string; icon: string; iconColor: string }> = {
  success: {
    container: 'bg-green-50 border-green-200',
    icon: '✓',
    iconColor: 'text-green-500',
  },
  error: {
    container: 'bg-red-50 border-red-200',
    icon: '✕',
    iconColor: 'text-red-500',
  },
  warning: {
    container: 'bg-yellow-50 border-yellow-200',
    icon: '⚠',
    iconColor: 'text-yellow-500',
  },
  info: {
    container: 'bg-blue-50 border-blue-200',
    icon: 'ℹ',
    iconColor: 'text-blue-500',
  },
}

export default function ToastContainer() {
  const { toasts, removeToast } = useToast()

  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
    >
      {toasts.map((toast) => {
        const styles = TOAST_STYLES[toast.type]
        return (
          <div
            key={toast.id}
            className={`
              pointer-events-auto
              flex items-start gap-3
              p-4 rounded-lg border shadow-lg
              animate-fadeInUp
              ${styles.container}
            `}
            role="alert"
          >
            <span className={`text-lg font-bold ${styles.iconColor}`} aria-hidden="true">
              {styles.icon}
            </span>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-900">{toast.title}</p>
              {toast.message && (
                <p className="mt-1 text-sm text-gray-600">{toast.message}</p>
              )}
              {toast.action && (
                <button
                  onClick={() => {
                    toast.action!.onClick()
                    removeToast(toast.id)
                  }}
                  className="mt-2 text-sm font-medium text-blue-600 hover:text-blue-700 underline"
                >
                  {toast.action.label}
                </button>
              )}
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="text-gray-400 hover:text-gray-600 transition-colors"
              aria-label="Fermer"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )
      })}
    </div>
  )
}
