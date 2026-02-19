# Next.js Static Chunk 404 Errors - Fix Plan

## Problem Summary

The application is experiencing 404 errors for Next.js static chunks and CSS files:

```
GET /_next/static/css/app/layout.css?v=1771239730028 404
GET /_next/static/chunks/webpack.js?v=1771239730028 404
GET /_next/static/chunks/main-app.js?v=1771239730028 404
GET /_next/static/chunks/app-pages-internals.js 404
GET /_next/static/chunks/app/(auth)/login/page.js 404
GET /_next/static/chunks/app/(auth)/layout.js 404
```

Additionally, there's a webpack cache warning:
```
Serializing big strings (133kiB) impacts deserialization performance
```

## Root Cause Analysis

### Issue 1: Cache Version Mismatch

The browser is requesting files with version query parameters that do not match the current build. The requested paths:
- `/_next/static/chunks/main-app.js`

But actual files in `.next/static/chunks/`:
- `main-app-3551577b0de13d8a.js` (with content hash)

This happens when:
1. The browser has cached an old build manifest
2. The `.next/cache` directory has corrupted or stale data
3. Hot Module Replacement (HMR) state is inconsistent

### Issue 2: Large Bundle Size

The `chunks/app/layout.js` file is 1.8MB which is excessively large. This is causing the webpack big string warning and indicates:
1. All client-side code is being bundled into the layout chunk
2. Code splitting is not working optimally
3. The `'use client'` directive in [`app/(auth)/layout.tsx`](app/app/(auth)/layout.tsx:1) forces client-side rendering

## Solution Plan

### Step 1: Clear Build Cache and Rebuild

The immediate fix is to clear all caches and rebuild:

```bash
# Stop the dev server
# Then run:
cd app
rm -rf .next
rm -rf node_modules/.cache
npm run dev
```

On Windows:
```cmd
cd app
rd /s /q .next
rd /s /q node_modules\.cache
npm run dev
```

### Step 2: Clear Browser Cache

After rebuilding, hard refresh the browser:
- Chrome/Edge: `Ctrl + Shift + R` or `Ctrl + F5`
- Or open DevTools, right-click refresh button, select "Empty Cache and Hard Reload"

### Step 3: Fix Large Bundle Issue (Optional Optimization)

The large bundle is caused by the `'use client'` directive in the auth layout. Consider:

1. Move the auth redirect logic to middleware instead of the layout component
2. Use loading states with Suspense boundaries
3. Split the auth context provider into a separate wrapper

### Step 4: Verify Middleware Configuration

The middleware at [`middleware.ts`](app/middleware.ts:67-68) has correct matcher config:
```typescript
export const config = {
  matcher: ['/dashboard/:path*', '/login', '/register', '/forgot-password', '/reset-password'],
}
```

This correctly excludes `/_next/*` paths, so middleware is not the cause.

## Quick Fix Commands

### Windows (cmd.exe):
```cmd
cd app && rd /s /q .next && npm run dev
```

### Or if using PowerShell:
```powershell
cd app; Remove-Item -Recurse -Force .next; npm run dev
```

### Then in browser:
Hard refresh with `Ctrl + Shift + R`

## Prevention

To prevent this issue in the future:

1. Add a cleanup script to [`package.json`](app/package.json):
```json
"scripts": {
  "clean": "rd /s /q .next node_modules\\.cache 2>nul || true",
  "dev:fresh": "npm run clean && npm run dev"
}
```

2. Consider adding a `.gitignore` entry for `.next/cache/` if not already present

## Architecture Diagram

```mermaid
flowchart TD
    A[Browser Request] --> B{Middleware Check}
    B -->|/_next/* paths| C[Skip - Serve Static Files]
    B -->|/dashboard/*| D{Has Session?}
    B -->|/login, /register| E{Has Session?}
    
    D -->|No| F[Redirect to /login]
    D -->|Yes| G[Continue to Dashboard]
    
    E -->|Yes| H[Redirect to /dashboard]
    E -->|No| I[Show Auth Page]
    
    C --> J[Serve from .next/static/]
    
    subgraph Build Cache
        K[webpack cache]
        L[.next/static/chunks/]
        M[Build Manifest]
    end
    
    J --> L
```

## Status

- [ ] Execute cache clear and rebuild
- [ ] Verify 404 errors are resolved
- [ ] Address bundle size optimization if needed