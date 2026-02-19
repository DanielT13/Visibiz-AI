# Phase 2 UX Improvements - Implementation Plan

## Overview

This document details the implementation plan for Phase 2 UX improvements: loading skeletons, empty states, and offline indicator.

---

## 1. Component Architecture

### New Components to Create

```
app/components/ui/
├── Skeleton.tsx         # Reusable skeleton loader
├── EmptyState.tsx       # Empty state with illustration
└── OfflineIndicator.tsx # Network status banner
```

---

## 2. Skeleton Component

### 2.1 Design Specification

The Skeleton component will be a flexible, reusable loading placeholder that mimics the shape of content.

```typescript
// Skeleton.tsx - Component API
interface SkeletonProps {
  variant?: 'text' | 'circular' | 'rectangular' | 'card'
  width?: string | number
  height?: string | number
  className?: string
  animation?: 'pulse' | 'wave' | 'none'
}
```

### 2.2 Usage Examples

```tsx
// Text skeleton
<Skeleton variant="text" width="60%" />

// Avatar skeleton
<Skeleton variant="circular" width={40} height={40} />

// Card skeleton
<Skeleton variant="card" className="h-24" />

// Custom skeleton
<Skeleton className="h-32 w-full rounded-lg" />
```

### 2.3 Animation Styles

```css
/* Pulse animation - default */
.animate-pulse {
  animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
}

/* Wave animation - more modern */
.animate-wave {
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: wave 1.5s ease-in-out infinite;
}
```

---

## 3. EmptyState Component

### 3.1 Design Specification

```typescript
// EmptyState.tsx - Component API
interface EmptyStateProps {
  icon?: React.ReactNode | string  // Emoji or icon component
  title: string
  description?: string
  action?: {
    label: string
    onClick: () => void
  }
  className?: string
}
```

### 3.2 Page-Specific Empty States

| Page | Icon | Title | Description | Action |
|------|------|-------|-------------|--------|
| Contacts | 👥 | Aucun contact | Ajoutez vos premiers contacts pour commencer vos campagnes | Ajouter un contact |
| Campaigns | 📢 | Aucune campagne | Créez votre première campagne pour atteindre vos clients | Créer une campagne |
| Messages | 💬 | Aucun message | Vos conversations apparaîtront ici | - |
| Templates | 📝 | Aucun template | Créez des templates pour vos messages WhatsApp | Créer un template |

### 3.3 Visual Design

```
┌─────────────────────────────────────┐
│                                     │
│              👥                     │
│                                     │
│       Aucun contact pour le         │
│           moment                    │
│                                     │
│   Ajoutez vos premiers contacts     │
│   pour commencer vos campagnes      │
│                                     │
│   [ + Ajouter un contact ]          │
│                                     │
└─────────────────────────────────────┘
```

---

## 4. OfflineIndicator Component

### 4.1 Design Specification

```typescript
// OfflineIndicator.tsx - Component API
interface OfflineIndicatorProps {
  position?: 'top' | 'bottom'
  className?: string
}
```

### 4.2 Behavior

- Shows when `navigator.onLine === false`
- Auto-hides when connection restored
- Sticks to top/bottom of viewport
- Yellow warning style for visibility

### 4.3 Visual Design

```
┌─────────────────────────────────────────────────┐
│ ⚠️ Vous êtes hors ligne. Les modifications     │
│    seront synchronisées automatiquement.        │
└─────────────────────────────────────────────────┘
```

---

## 5. Page-Specific Skeleton Layouts

### 5.1 Contacts Page Skeleton

```
┌─────────────────────────────────────────────────────────────┐
│ [████████████] [████████] [██████]           [██████████]  │ <- Header
├─────────────────────────────────────────────────────────────┤
│ [████████████████████████████████]  [██████████]           │ <- Search/Filter
├─────────────────────────────────────────────────────────────┤
│ ┌─────────────────────────────────────────────────────────┐│
│ │ [██] [████████████████] [██████] [██████] [██████]     ││ <- Contact row 1
│ ├─────────────────────────────────────────────────────────┤│
│ │ [██] [████████████████] [██████] [██████] [██████]     ││ <- Contact row 2
│ ├─────────────────────────────────────────────────────────┤│
│ │ [██] [████████████████] [██████] [██████] [██████]     ││ <- Contact row 3
│ └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

### 5.2 Campaigns Page Skeleton

```
┌─────────────────────────────────────────────────────────────┐
│ [████████████]                        [████████████████]   │ <- Header
├─────────────────────────────────────────────────────────────┤
│ [████████] [████████]                                      │ <- Filters
├─────────────────────────────────────────────────────────────┤
│ ┌─────────────────────────────────────────────────────────┐│
│ │ [████████████████] [████████] [██████] [████████████]  ││ <- Campaign card 1
│ └─────────────────────────────────────────────────────────┘│
│ ┌─────────────────────────────────────────────────────────┐│
│ │ [████████████████] [████████] [██████] [████████████]  ││ <- Campaign card 2
│ └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

### 5.3 Messages Page Skeleton

```
┌─────────────────────────────────────────────────────────────┐
│ [████████████]                        [████████████████]   │ <- Header
├─────────────────────────────────────────────────────────────┤
│ ┌──────────────┐ ┌────────────────────────────────────────┐│
│ │ [██] [█████] │ │                                        ││
│ │ [██] [█████] │ │         [████████████████]             ││
│ │ [██] [█████] │ │                                        ││
│ │ [██] [█████] │ │         [████████████]                 ││
│ │ [██] [█████] │ │                                        ││
│ └──────────────┘ └────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

### 5.4 Templates Page Skeleton

```
┌─────────────────────────────────────────────────────────────┐
│ [████████████]                        [████████████████]   │ <- Header
├─────────────────────────────────────────────────────────────┤
│ [████████] [████████] [████████]                           │ <- Filters
├─────────────────────────────────────────────────────────────┤
│ ┌─────────────────────────────────────────────────────────┐│
│ │ [████████████] [████████]                              ││
│ │ [████████████████████████████████████████████████████] ││ <- Template card
│ │ [████████] [████████]                                  ││
│ └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

---

## 6. Implementation Details

### 6.1 Skeleton Component Code

```tsx
// app/components/ui/Skeleton.tsx
'use client'

import { cn } from '@/lib/utils' // If available, or use template literal

interface SkeletonProps {
  variant?: 'text' | 'circular' | 'rectangular' | 'card'
  width?: string | number
  height?: string | number
  className?: string
  animation?: 'pulse' | 'wave' | 'none'
}

const variantStyles = {
  text: 'rounded',
  circular: 'rounded-full',
  rectangular: 'rounded-lg',
  card: 'rounded-lg',
}

const animationStyles = {
  pulse: 'animate-pulse',
  wave: 'animate-wave',
  none: '',
}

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
  if (!height) {
    switch (variant) {
      case 'text':
        style.height = '1em'
        break
      case 'card':
        style.height = '80px'
        break
    }
  }

  return (
    <div
      className={cn(
        'bg-gray-200',
        variantStyles[variant],
        animationStyles[animation],
        className
      )}
      style={style}
      aria-hidden="true"
    />
  )
}

// Helper function for className merging
function cn(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(' ')
}
```

### 6.2 EmptyState Component Code

```tsx
// app/components/ui/EmptyState.tsx
'use client'

interface EmptyStateProps {
  icon?: React.ReactNode | string
  title: string
  description?: string
  action?: {
    label: string
    onClick: () => void
  }
  className?: string
}

export default function EmptyState({
  icon = '📭',
  title,
  description,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div className={`flex flex-col items-center justify-center py-12 px-4 ${className}`}>
      <div className="text-6xl mb-4" aria-hidden="true">
        {typeof icon === 'string' ? icon : icon}
      </div>
      <h3 className="text-lg font-semibold text-gray-900 text-center mb-2">
        {title}
      </h3>
      {description && (
        <p className="text-sm text-gray-500 text-center max-w-sm mb-6">
          {description}
        </p>
      )}
      {action && (
        <button
          onClick={action.onClick}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
        >
          {action.label}
        </button>
      )}
    </div>
  )
}
```

### 6.3 OfflineIndicator Component Code

```tsx
// app/components/ui/OfflineIndicator.tsx
'use client'

import { useState, useEffect } from 'react'

interface OfflineIndicatorProps {
  position?: 'top' | 'bottom'
  className?: string
}

export default function OfflineIndicator({
  position = 'top',
  className = '',
}: OfflineIndicatorProps) {
  const [isOffline, setIsOffline] = useState(false)

  useEffect(() => {
    // Check initial state
    setIsOffline(!navigator.onLine)

    const handleOnline = () => setIsOffline(false)
    const handleOffline = () => setIsOffline(true)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  if (!isOffline) return null

  const positionClass = position === 'top' ? 'top-0' : 'bottom-0'

  return (
    <div
      className={`
        fixed ${positionClass} left-0 right-0 z-40
        bg-yellow-500 text-white text-center py-2 px-4
        flex items-center justify-center gap-2
        ${className}
      `}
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
```

---

## 7. CSS Additions

Add to [`app/app/globals.css`](app/app/globals.css):

```css
/* Skeleton wave animation */
@keyframes wave {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

.animate-wave {
  background: linear-gradient(
    90deg,
    #f3f4f6 25%,
    #e5e7eb 50%,
    #f3f4f6 75%
  );
  background-size: 200% 100%;
  animation: wave 1.5s ease-in-out infinite;
}

/* Fade in animation for content */
@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.animate-fadeIn {
  animation: fadeIn 0.3s ease-in-out;
}

/* Toast fade in up animation */
@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-fadeInUp {
  animation: fadeInUp 0.3s ease-out;
}
```

---

## 8. Integration Points

### 8.1 Contacts Page Integration

File: [`app/app/(dashboard)/dashboard/contacts/page.tsx`](app/app/(dashboard)/dashboard/contacts/page.tsx)

```tsx
// Add imports
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'

// Add ContactsSkeleton component
function ContactsSkeleton() {
  return (
    <div className="space-y-4">
      {/* Search bar skeleton */}
      <div className="flex gap-4 mb-6">
        <Skeleton className="h-10 flex-1" />
        <Skeleton className="h-10 w-32" />
      </div>
      
      {/* Table skeleton */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="p-4 border-b">
          <Skeleton variant="text" width="30%" />
        </div>
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="p-4 border-b flex items-center gap-4">
            <Skeleton variant="circular" width={40} height={40} />
            <div className="flex-1">
              <Skeleton variant="text" width="40%" className="mb-2" />
              <Skeleton variant="text" width="60%" />
            </div>
            <Skeleton className="h-6 w-16" />
            <Skeleton className="h-6 w-20" />
          </div>
        ))}
      </div>
    </div>
  )
}

// In the component render:
if (loading) {
  return <ContactsSkeleton />
}

if (contacts.length === 0) {
  return (
    <EmptyState
      icon="👥"
      title="Aucun contact pour le moment"
      description="Ajoutez vos premiers contacts pour commencer vos campagnes marketing."
      action={{
        label: '+ Ajouter un contact',
        onClick: () => openCreateModal(),
      }}
    />
  )
}
```

### 8.2 Dashboard Layout Integration

File: [`app/app/(dashboard)/layout.tsx`](app/app/(dashboard)/layout.tsx)

```tsx
// Add import
import OfflineIndicator from '@/components/ui/OfflineIndicator'

// In the return statement, add OfflineIndicator at the top
return (
  <ToastProvider>
    <div className="min-h-screen bg-gray-100">
      <OfflineIndicator position="top" />
      {/* Rest of the layout */}
    </div>
  </ToastProvider>
)
```

---

## 9. Testing Checklist

### 9.1 Skeleton Tests
- [ ] Skeleton displays correctly on slow network
- [ ] Animation is smooth and not jarring
- [ ] Skeleton dimensions match actual content
- [ ] No layout shift when content loads

### 9.2 Empty State Tests
- [ ] Empty state displays when no data
- [ ] Action button works correctly
- [ ] Responsive on mobile devices
- [ ] Icon displays correctly

### 9.3 Offline Indicator Tests
- [ ] Shows when network is disconnected
- [ ] Hides when network is restored
- [ ] Does not block interactions
- [ ] Correct z-index layering

---

## 10. File Changes Summary

| File | Action | Description |
|------|--------|-------------|
| `app/components/ui/Skeleton.tsx` | Create | Reusable skeleton loader |
| `app/components/ui/EmptyState.tsx` | Create | Empty state component |
| `app/components/ui/OfflineIndicator.tsx` | Create | Offline status banner |
| `app/app/globals.css` | Modify | Add skeleton animations |
| `app/app/(dashboard)/dashboard/contacts/page.tsx` | Modify | Add skeleton and empty state |
| `app/app/(dashboard)/dashboard/campaigns/page.tsx` | Modify | Add skeleton and empty state |
| `app/app/(dashboard)/dashboard/messages/page.tsx` | Modify | Add skeleton and empty state |
| `app/app/(dashboard)/dashboard/templates/page.tsx` | Modify | Add skeleton and empty state |
| `app/app/(dashboard)/layout.tsx` | Modify | Add OfflineIndicator |

---

## 11. Mermaid Diagram - Component Flow

```mermaid
flowchart TB
    subgraph UI_Components
        Skeleton[Skeleton.tsx]
        EmptyState[EmptyState.tsx]
        OfflineIndicator[OfflineIndicator.tsx]
    end

    subgraph Pages
        Contacts[Contacts Page]
        Campaigns[Campaigns Page]
        Messages[Messages Page]
        Templates[Templates Page]
    end

    subgraph Layout
        DashboardLayout[Dashboard Layout]
    end

    Skeleton --> Contacts
    Skeleton --> Campaigns
    Skeleton --> Messages
    Skeleton --> Templates

    EmptyState --> Contacts
    EmptyState --> Campaigns
    EmptyState --> Messages
    EmptyState --> Templates

    OfflineIndicator --> DashboardLayout
```

---

## Next Steps

1. Switch to Code mode to implement the components
2. Create the three new UI components
3. Add CSS animations to globals.css
4. Integrate into each page
5. Test on various devices and network conditions
