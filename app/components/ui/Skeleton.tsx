'use client'

interface SkeletonProps {
  variant?: 'text' | 'circular' | 'rectangular' | 'card'
  width?: string | number
  height?: string | number
  className?: string
  animation?: 'pulse' | 'wave' | 'none'
}

const variantStyles: Record<string, string> = {
  text: 'rounded',
  circular: 'rounded-full',
  rectangular: 'rounded-lg',
  card: 'rounded-lg',
}

const animationStyles: Record<string, string> = {
  pulse: 'animate-pulse',
  wave: 'animate-wave',
  none: '',
}

/**
 * Reusable skeleton loader component for loading states.
 * Mimics the shape of content while data is being fetched.
 * 
 * @example
 * // Text skeleton
 * <Skeleton variant="text" width="60%" />
 * 
 * // Avatar skeleton
 * <Skeleton variant="circular" width={40} height={40} />
 * 
 * // Card skeleton
 * <Skeleton variant="card" className="h-24 w-full" />
 */
export default function Skeleton({
  variant = 'text',
  width,
  height,
  className = '',
  animation = 'pulse',
}: SkeletonProps) {
  const style: React.CSSProperties = {}
  
  if (width !== undefined) {
    style.width = typeof width === 'number' ? `${width}px` : width
  }
  if (height !== undefined) {
    style.height = typeof height === 'number' ? `${height}px` : height
  }

  // Default heights for variants
  if (!height && !className.includes('h-')) {
    switch (variant) {
      case 'text':
        style.height = '1em'
        break
      case 'card':
        style.height = '80px'
        break
      case 'circular':
        // Circular should have explicit width/height
        break
    }
  }

  return (
    <div
      className={`
        bg-gray-200
        ${variantStyles[variant]}
        ${animationStyles[animation]}
        ${className}
      `.trim().replace(/\s+/g, ' ')}
      style={style}
      aria-hidden="true"
    />
  )
}

/**
 * Helper component for a skeleton table row
 */
export function SkeletonTableRow({ columns = 4 }: { columns?: number }) {
  return (
    <div className="flex items-center gap-4 p-4 border-b border-gray-100">
      <Skeleton variant="circular" width={40} height={40} />
      {Array.from({ length: columns }).map((_, i) => (
        <Skeleton key={i} className="h-4 flex-1" />
      ))}
    </div>
  )
}

/**
 * Helper component for a skeleton card
 */
export function SkeletonCard() {
  return (
    <div className="bg-white rounded-lg shadow p-4 space-y-3">
      <div className="flex justify-between items-start">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-6 w-16 rounded-full" />
      </div>
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-3/4" />
      <div className="flex gap-2 pt-2">
        <Skeleton className="h-8 w-20" />
        <Skeleton className="h-8 w-20" />
      </div>
    </div>
  )
}

/**
 * Helper component for a skeleton list item
 */
export function SkeletonListItem() {
  return (
    <div className="flex items-center gap-3 p-3 border-b border-gray-100">
      <Skeleton variant="circular" width={48} height={48} />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-3 w-1/2" />
      </div>
      <Skeleton className="h-6 w-16 rounded-full" />
    </div>
  )
}

/**
 * Helper component for a skeleton stats card
 */
export function SkeletonStatsCard() {
  return (
    <div className="bg-white rounded-lg shadow p-4">
      <Skeleton className="h-4 w-24 mb-2" />
      <Skeleton className="h-8 w-16 mb-1" />
      <Skeleton className="h-3 w-32" />
    </div>
  )
}
