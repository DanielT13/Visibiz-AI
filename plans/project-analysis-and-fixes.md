# Visibiz AI - Project Analysis & Correction Plan

## Executive Summary

The project is a Next.js 14 SaaS MVP for Togolese SMEs, using Supabase for authentication and database. The codebase is generally well-structured, but several issues need to be addressed for production readiness.

---

## Issues Identified

### 1. CRITICAL: Deprecated Supabase Auth Package

**File:** [`middleware.ts`](app/middleware.ts:1)

**Problem:** The project uses `@supabase/auth-helpers-nextjs` which is **deprecated**. This package is no longer maintained and may cause issues with newer Supabase versions.

**Current Code:**
```typescript
import { createMiddlewareClient } from '@supabase/auth-helpers-nextjs'
```

**Solution:** Migrate to `@supabase/ssr` package which is the official replacement.

---

### 2. CRITICAL: Missing RLS Policies

**File:** [`001_initial_schema.sql`](app/supabase/migrations/001_initial_schema.sql:1)

**Problem:** RLS is enabled on several tables but policies are missing:

| Table | Status | Issue |
|-------|--------|-------|
| `waitlist` | ❌ Missing | Anonymous users cannot insert |
| `profiles` | ❌ Missing | Users cannot manage their profile |
| `daily_stats` | ❌ Missing | No read policy |
| `payments` | ❌ Missing | No read policy |

**Impact:** 
- Waitlist form will fail with "permission denied"
- Users cannot create/update their profiles
- Dashboard analytics will fail

---

### 3. MEDIUM: Hardcoded Supabase URL

**File:** [`layout.tsx`](app/app/layout.tsx:5)

**Problem:** Contains hardcoded fallback Supabase URL:
```typescript
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://fhrzdljtcgqgwwcbauld.supabase.co'
```

**Risk:** 
- Exposes production database URL in code
- Could lead to accidental connection to wrong database

---

### 4. MEDIUM: Poor Business Creation UX

**File:** [`dashboard/page.tsx`](app/app/(dashboard)/dashboard/page.tsx:38)

**Problem:** Uses browser `prompt()` for business creation:
```typescript
const businessName = prompt('Nom de votre entreprise:')
```

**Issues:**
- Not mobile-friendly
- No validation
- Poor user experience
- Blocks UI

---

### 5. LOW: Type Definition Mismatch

**File:** [`dashboard/page.tsx`](app/app/(dashboard)/dashboard/page.tsx:8)

**Problem:** Local `Business` interface doesn't match database types in [`types/database.ts`](app/types/database.ts:14).

**Current:**
```typescript
interface Business {
  id: string
  name: string
  plan: string
  status: string
}
```

**Should use:**
```typescript
import { Business } from '@/types/database'
```

---

### 6. LOW: Missing Error Handling

**File:** [`dashboard/page.tsx`](app/app/(dashboard)/dashboard/page.tsx:24)

**Problem:** No error feedback to user when `fetchBusinesses` fails.

---

## Proposed Corrections

### Phase 1: Critical Fixes

#### 1.1 Update Middleware to use @supabase/ssr

```typescript
// middleware.ts - Updated version
import { createServerClient } from '@supabase/ssr'
import { NextRequest, NextResponse } from 'next/server'

export async function middleware(request: NextRequest) {
  const res = NextResponse.next()
  
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => {
          return request.cookies.getAll().map(cookie => ({
            name: cookie.name,
            value: cookie.value,
          }))
        },
        setAll: (cookies) => {
          cookies.forEach(cookie => {
            res.cookies.set(cookie.name, cookie.value)
          })
        },
      },
    }
  )

  const { data: { session } } = await supabase.auth.getSession()

  const pathname = request.nextUrl.pathname

  if (pathname.startsWith('/dashboard') && !session) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  if ((pathname.startsWith('/login') || pathname.startsWith('/register')) && session) {
    return NextResponse.redirect(new URL('/dashboard', request.url))
  }

  return res
}

export const config = {
  matcher: ['/dashboard/:path*', '/login', '/register', '/forgot-password', '/reset-password'],
}
```

#### 1.2 Add Missing RLS Policies

```sql
-- Add to 001_initial_schema.sql

-- RLS Policy for waitlist (anonymous inserts)
CREATE POLICY "Anyone can insert into waitlist"
    ON waitlist FOR INSERT
    WITH CHECK (true);

-- RLS Policy for profiles
CREATE POLICY "Users can view their own profile"
    ON profiles FOR SELECT
    USING (id = auth.uid());

CREATE POLICY "Users can update their own profile"
    ON profiles FOR UPDATE
    USING (id = auth.uid());

CREATE POLICY "Users can insert their own profile"
    ON profiles FOR INSERT
    WITH CHECK (id = auth.uid());

-- RLS Policy for daily_stats
CREATE POLICY "Users can view daily_stats for their businesses"
    ON daily_stats FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = daily_stats.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

-- RLS Policy for payments
CREATE POLICY "Users can view payments for their businesses"
    ON payments FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = payments.business_id
            AND businesses.owner_id = auth.uid()
        )
    );
```

---

### Phase 2: Medium Priority Fixes

#### 2.1 Remove Hardcoded URL

```typescript
// layout.tsx - Remove hardcoded fallback
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL

// Only add preconnect if URL exists
{supabaseUrl && (
  <link rel="preconnect" href={new URL(supabaseUrl).origin} />
)}
```

#### 2.2 Create Business Modal Component

Create a proper modal component for business creation instead of using `prompt()`.

---

### Phase 3: Low Priority Fixes

#### 3.1 Use Shared Types

Import `Business` type from [`types/database.ts`](app/types/database.ts:14) instead of redefining.

#### 3.2 Add Error Handling

Add toast notifications or error messages for failed operations.

---

## Package Updates Required

```json
{
  "dependencies": {
    "@supabase/ssr": "^0.1.0"  // Add this
  }
}
```

Note: `@supabase/auth-helpers-nextjs` can be removed after migration.

---

## Testing Checklist

After implementing fixes:

- [ ] `npm run build` completes without errors
- [ ] Waitlist form submission works
- [ ] User registration works
- [ ] User login works
- [ ] Dashboard loads correctly
- [ ] Business creation works
- [ ] Protected routes redirect when not authenticated
- [ ] No console errors in browser

---

## Architecture Diagram

```mermaid
flowchart TB
    subgraph Client
        LP[Landing Page]
        AUTH[Auth Pages]
        DASH[Dashboard]
    end
    
    subgraph Middleware
        MW[Auth Middleware]
    end
    
    subgraph Supabase
        AUTH_SVC[Auth Service]
        DB[(PostgreSQL)]
        RLS[Row Level Security]
    end
    
    LP --> |Waitlist Form| API[/api/waitlist]
    API --> DB
    DB --> RLS
    
    AUTH --> MW
    MW --> AUTH_SVC
    DASH --> MW
    MW --> |Protected| DASH
    
    DASH --> |CRUD| DB
```

---

## Next Steps

1. **Switch to Code mode** to implement the fixes
2. Run `npm install @supabase/ssr` in the app directory
3. Update middleware.ts
4. Add missing RLS policies to Supabase
5. Fix remaining issues
6. Test thoroughly

---

*Analysis completed: 2026-02-13*
