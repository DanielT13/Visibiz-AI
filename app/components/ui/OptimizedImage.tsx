'use client'

import Image from 'next/image'
import React from 'react'

type Props = React.ComponentProps<typeof Image> & { alt: string }

export default function OptimizedImage({
  alt,
  sizes,
  priority,
  loading,
  ...rest
}: Props) {
  // Default layout behavior; prefer modern formats in public/images/optimized when available
  return (
    <Image
      {...rest}
      alt={alt}
      sizes={sizes ?? '100vw'}
      priority={priority ?? false}
      loading={loading ?? 'lazy'}
    />
  )
}
