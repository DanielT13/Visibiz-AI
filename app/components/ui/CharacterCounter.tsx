'use client'

interface CharacterCounterProps {
  /** Current character count */
  current: number
  /** Maximum character limit */
  max: number
  /** Additional CSS classes */
  className?: string
  /** Ratio at which to show warning color (default: 0.8 = 80%) */
  showWarningAt?: number
  /** Ratio at which to show error color (default: 0.95 = 95%) */
  showErrorAt?: number
  /** Show remaining characters instead of count */
  showRemaining?: boolean
}

/**
 * Character counter component for text areas.
 * Shows current count with color-coded warnings as limit approaches.
 * 
 * @example
 * <textarea
 *   value={message}
 *   onChange={(e) => setMessage(e.target.value)}
 *   maxLength={1000}
 * />
 * <CharacterCounter current={message.length} max={1000} />
 */
export default function CharacterCounter({
  current,
  max,
  className = '',
  showWarningAt = 0.8,
  showErrorAt = 0.95,
  showRemaining = false,
}: CharacterCounterProps) {
  const ratio = current / max
  const remaining = max - current

  const getColor = () => {
    if (ratio >= showErrorAt) return 'text-red-600 font-medium'
    if (ratio >= showWarningAt) return 'text-yellow-600 font-medium'
    return 'text-gray-500'
  }

  const displayText = showRemaining 
    ? `${remaining} restant${remaining > 1 ? 's' : ''}`
    : `${current}/${max}`

  return (
    <div className={`text-sm ${getColor()} ${className}`}>
      {displayText}
    </div>
  )
}

/**
 * WhatsApp message character limits
 */
export const WHATSAPP_LIMITS = {
  /** Standard text message limit */
  TEXT_MESSAGE: 4096,
  /** Template message body limit */
  TEMPLATE_BODY: 1024,
  /** Recommended marketing message limit */
  MARKETING_MESSAGE: 1000,
  /** Template name limit */
  TEMPLATE_NAME: 512,
} as const

/**
 * Hook to track character count with validation
 */
export function useCharacterCount(
  value: string,
  max: number,
  options?: {
    showWarningAt?: number
    showErrorAt?: number
  }
) {
  const current = value.length
  const ratio = current / max
  const remaining = max - current
  const isOverLimit = current > max
  const isNearLimit = ratio >= (options?.showWarningAt ?? 0.8)
  const isAtLimit = ratio >= (options?.showErrorAt ?? 0.95)

  return {
    current,
    max,
    ratio,
    remaining,
    isOverLimit,
    isNearLimit,
    isAtLimit,
    isValid: !isOverLimit,
  }
}
