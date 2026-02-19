# Phase 3 UX Improvements - Implementation Plan

## Overview

This document details the implementation plan for Phase 3 UX improvements: bottom navigation bar, character counters, and pagination.

---

## 1. Bottom Navigation Bar (Mobile)

### 1.1 Design Specification

A fixed bottom navigation bar for mobile devices that provides quick access to primary sections.

```
┌─────────────────────────────────────┐
│                                     │
│         [Content Area]              │
│                                     │
├─────────────────────────────────────┤
│  🏠    👥    💬    📢    ⋯        │
│ Home  Contacts Msgs  Camp  More    │
└─────────────────────────────────────┘
```

### 1.2 Component API

```typescript
// BottomNav.tsx
interface NavItem {
  href: string
  label: string
  icon: React.ReactNode
}

interface BottomNavProps {
  items: NavItem[]
  activePath: string
}
```

### 1.3 Implementation Details

- Fixed position at bottom of viewport on mobile (md:hidden)
- Safe area inset for notched devices
- Active state highlighting
- Haptic feedback on tap (if supported)
- Hide on scroll down, show on scroll up (optional)

### 1.4 Files to Create/Modify

| File | Action |
|------|--------|
| `app/components/ui/BottomNav.tsx` | Create |
| `app/app/(dashboard)/layout.tsx` | Modify - add BottomNav |

---

## 2. Character Counter Component

### 2.1 Design Specification

A character counter for text areas that shows current count and limit.

```
Message: [________________] 245/1000
                              ↑
                         Color changes:
                         - Gray: under 80%
                         - Yellow: 80-95%
                         - Red: over 95%
```

### 2.2 Component API

```typescript
// CharacterCounter.tsx
interface CharacterCounterProps {
  current: number
  max: number
  className?: string
  showWarningAt?: number  // Default: 0.8 (80%)
  showErrorAt?: number    // Default: 0.95 (95%)
}
```

### 2.3 Usage Examples

```tsx
// In campaign form
<textarea
  value={message}
  onChange={(e) => setMessage(e.target.value)}
  maxLength={1000}
/>
<CharacterCounter current={message.length} max={1000} />

// In template form
<textarea
  value={body}
  onChange={(e) => setBody(e.target.value)}
  maxLength={1024}
/>
<CharacterCounter current={body.length} max={1024} />
```

### 2.4 WhatsApp Message Limits

| Message Type | Character Limit |
|--------------|-----------------|
| Text message | 4096 characters |
| Template message | 1024 characters (body) |
| Marketing message | 1000 characters (recommended) |

### 2.5 Files to Create/Modify

| File | Action |
|------|--------|
| `app/components/ui/CharacterCounter.tsx` | Create |
| `app/app/(dashboard)/dashboard/campaigns/page.tsx` | Modify |
| `app/app/(dashboard)/dashboard/templates/page.tsx` | Modify |

---

## 3. Pagination Component

### 3.1 Design Specification

A reusable pagination component for large data lists.

```
┌─────────────────────────────────────────────────┐
│  ◀  1  2  3  ...  10  11  ▶                    │
│                                                 │
│  Showing 1-20 of 200 contacts                   │
└─────────────────────────────────────────────────┘
```

### 3.2 Component API

```typescript
// Pagination.tsx
interface PaginationProps {
  currentPage: number
  totalPages: number
  totalItems: number
  itemsPerPage: number
  onPageChange: (page: number) => void
  showItemCount?: boolean
  maxVisiblePages?: number  // Default: 5
}
```

### 3.3 Usage Examples

```tsx
// In contacts page
const [page, setPage] = useState(1)
const itemsPerPage = 20

const paginatedContacts = contacts.slice(
  (page - 1) * itemsPerPage,
  page * itemsPerPage
)

<Pagination
  currentPage={page}
  totalPages={Math.ceil(contacts.length / itemsPerPage)}
  totalItems={contacts.length}
  itemsPerPage={itemsPerPage}
  onPageChange={setPage}
/>
```

### 3.4 Mobile-Friendly Design

On mobile, show simplified pagination:
```
┌─────────────────────────────────────┐
│  ◀  Page 3 of 11  ▶                │
│  Showing 41-60 of 200               │
└─────────────────────────────────────┘
```

### 3.5 Files to Create/Modify

| File | Action |
|------|--------|
| `app/components/ui/Pagination.tsx` | Create |
| `app/app/(dashboard)/dashboard/contacts/page.tsx` | Modify |
| `app/app/(dashboard)/dashboard/campaigns/page.tsx` | Modify |

---

## 4. Implementation Order

### Step 1: Create Components
1. `BottomNav.tsx` - Bottom navigation bar
2. `CharacterCounter.tsx` - Character counter
3. `Pagination.tsx` - Pagination component

### Step 2: Integrate BottomNav
- Add to dashboard layout
- Configure navigation items
- Test on mobile viewport

### Step 3: Add Character Counters
- Campaign message form
- Template body form
- AI message generator

### Step 4: Add Pagination
- Contacts page (most important - can have many contacts)
- Campaigns page (secondary)

### Step 5: Testing
- Test on various screen sizes
- Test with large datasets
- Test character limits

---

## 5. Component Architecture

```mermaid
flowchart TB
    subgraph UI_Components
        BottomNav[BottomNav.tsx]
        CharacterCounter[CharacterCounter.tsx]
        Pagination[Pagination.tsx]
    end

    subgraph Pages
        Contacts[Contacts Page]
        Campaigns[Campaigns Page]
        Templates[Templates Page]
    end

    subgraph Layout
        DashboardLayout[Dashboard Layout]
    end

    BottomNav --> DashboardLayout
    CharacterCounter --> Campaigns
    CharacterCounter --> Templates
    Pagination --> Contacts
    Pagination --> Campaigns
```

---

## 6. Code Templates

### 6.1 BottomNav Component

```tsx
// app/components/ui/BottomNav.tsx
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

export default function BottomNav({ items }: BottomNavProps) {
  const pathname = usePathname()

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-200 md:hidden safe-area-inset-bottom">
      <div className="flex justify-around items-center h-16">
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
            >
              <span className="text-xl mb-1">{item.icon}</span>
              <span className="text-xs font-medium">{item.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
```

### 6.2 CharacterCounter Component

```tsx
// app/components/ui/CharacterCounter.tsx
'use client'

interface CharacterCounterProps {
  current: number
  max: number
  className?: string
  showWarningAt?: number
  showErrorAt?: number
}

export default function CharacterCounter({
  current,
  max,
  className = '',
  showWarningAt = 0.8,
  showErrorAt = 0.95,
}: CharacterCounterProps) {
  const ratio = current / max

  const getColor = () => {
    if (ratio >= showErrorAt) return 'text-red-600'
    if (ratio >= showWarningAt) return 'text-yellow-600'
    return 'text-gray-500'
  }

  return (
    <div className={`text-sm ${getColor()} ${className}`}>
      {current}/{max}
    </div>
  )
}
```

### 6.3 Pagination Component

```tsx
// app/components/ui/Pagination.tsx
'use client'

import { useState } from 'react'

interface PaginationProps {
  currentPage: number
  totalPages: number
  totalItems: number
  itemsPerPage: number
  onPageChange: (page: number) => void
  showItemCount?: boolean
  maxVisiblePages?: number
}

export default function Pagination({
  currentPage,
  totalPages,
  totalItems,
  itemsPerPage,
  onPageChange,
  showItemCount = true,
  maxVisiblePages = 5,
}: PaginationProps) {
  const startItem = (currentPage - 1) * itemsPerPage + 1
  const endItem = Math.min(currentPage * itemsPerPage, totalItems)

  const getVisiblePages = () => {
    const pages: (number | 'ellipsis')[] = []
    const halfVisible = Math.floor(maxVisiblePages / 2)

    if (totalPages <= maxVisiblePages) {
      return Array.from({ length: totalPages }, (_, i) => i + 1)
    }

    // Always show first page
    pages.push(1)

    let startPage = Math.max(2, currentPage - halfVisible)
    let endPage = Math.min(totalPages - 1, currentPage + halfVisible)

    if (startPage > 2) {
      pages.push('ellipsis')
    }

    for (let i = startPage; i <= endPage; i++) {
      pages.push(i)
    }

    if (endPage < totalPages - 1) {
      pages.push('ellipsis')
    }

    // Always show last page
    if (totalPages > 1) {
      pages.push(totalPages)
    }

    return pages
  }

  if (totalPages <= 1) return null

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4">
      {/* Item count */}
      {showItemCount && (
        <p className="text-sm text-gray-500">
          Affichage {startItem}-{endItem} sur {totalItems}
        </p>
      )}

      {/* Page navigation */}
      <div className="flex items-center gap-1">
        {/* Previous button */}
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="px-3 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
        >
          ← Précédent
        </button>

        {/* Page numbers - desktop */}
        <div className="hidden sm:flex items-center gap-1">
          {getVisiblePages().map((page, index) => (
            page === 'ellipsis' ? (
              <span key={`ellipsis-${index}`} className="px-2 text-gray-400">...</span>
            ) : (
              <button
                key={page}
                onClick={() => onPageChange(page)}
                className={`
                  w-10 h-10 rounded-lg text-sm font-medium transition-colors
                  ${currentPage === page
                    ? 'bg-blue-600 text-white'
                    : 'hover:bg-gray-100 text-gray-700'}
                `}
              >
                {page}
              </button>
            )
          ))}
        </div>

        {/* Page indicator - mobile */}
        <div className="sm:hidden px-3 py-2 text-sm text-gray-600">
          Page {currentPage} / {totalPages}
        </div>

        {/* Next button */}
        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="px-3 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
        >
          Suivant →
        </button>
      </div>
    </div>
  )
}
```

---

## 7. Testing Checklist

### BottomNav
- [ ] Displays correctly on mobile
- [ ] Hidden on desktop (md breakpoint)
- [ ] Active state highlights correctly
- [ ] Navigation works properly
- [ ] Safe area inset works on notched devices

### CharacterCounter
- [ ] Shows correct count
- [ ] Color changes at warning threshold
- [ ] Color changes at error threshold
- [ ] Works with maxLength on textarea

### Pagination
- [ ] Displays correct page numbers
- [ ] Previous/Next buttons work
- [ ] Disabled states work correctly
- [ ] Item count shows correctly
- [ ] Mobile-friendly layout works

---

## Next Steps

1. Switch to Code mode to implement the components
2. Create the three new UI components
3. Integrate into pages
4. Test on various devices
