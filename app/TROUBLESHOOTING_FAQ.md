# Troubleshooting & FAQ

Solutions to common issues and answers to frequently asked questions.

## 🔴 Critical Issues

### App won't start: "Cannot find module 'next'"

**Cause:** Dependencies not installed  
**Fix:**
```powershell
npm install
npm run dev
```

---

### Auth login fails but registration works

**Cause:** Supabase provider not enabled  
**Fix:**
1. Go to [app.supabase.com](https://app.supabase.com) → Your Project
2. Auth → Providers → Check "Email" is enabled
3. Check "Confirm email" toggle (set based on your needs)

---

### "Invalid API key" or Supabase won't connect

**Cause:** Wrong credentials in `.env.local`  
**Fix:**
1. Check `.env.local` has these keys:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   ```
2. Copy fresh credentials from [app.supabase.com](https://app.supabase.com):
   - Settings → API
   - Copy "Project URL" and "anon" key
3. Restart dev server: `Ctrl+C` then `npm run dev`

---

### Port 3000 already in use

**Cause:** Dev server still running from before  
**Fix:**
```powershell
# Option 1: Kill process using port 3000
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# Option 2: Use different port
npm run dev -- -p 3001

# Then visit: http://localhost:3001
```

---

## 🟡 Common Issues

### Images not loading (404 errors)

**Cause:** Images in wrong folder or path incorrect  
**Fix:**
1. Check images exist: `public/images/optimized/`
2. Verify file paths start with `/`:
   ```tsx
   ✅ src="/images/optimized/hero.webp"
   ❌ src="images/optimized/hero.webp"
   ❌ src="./images/optimized/hero.webp"
   ```
3. Check file extension is correct (`.webp`, `.png`, etc.)
4. Check DevTools → Network tab for 404s

---

### Component not updating when I change code

**Cause:** Hot reload didn't work  
**Fix:**
```powershell
# Stop dev server
Ctrl+C

# Clear Next.js cache
rm -r .next

# Restart
npm run dev
```

---

### TypeScript errors on save

**Cause:** Missing type definitions  
**Fix:**
1. Check error message carefully
2. Add types based on import:
   ```tsx
   // Wrong
   const [count, setCount] = useState(0)
   
   // Right (with type)
   const [count, setCount] = useState<number>(0)
   ```
3. Run: `npm run build` to verify

---

### Tailwind classes not working

**Cause:** Class name not recognized  
**Fix:**
1. Verify correct spelling: `flex` not `flexbox`
2. Check `tailwind.config.ts` includes your files:
   ```ts
   content: [
     './app/**/*.{js,ts,jsx,tsx}',
     './components/**/*.{js,ts,jsx,tsx}',
   ]
   ```
3. Restart dev server (Tailwind needs rebuild)

---

### Form submission fails silently

**Cause:** API endpoint not working or validation error  
**Fix:**
1. Check browser DevTools → Network tab
2. Look for the API request (should show request/response)
3. Check response status: 200 (good) vs 400/500 (error)
4. Check server logs in terminal for errors
5. Verify API route exists: `app/api/waitlist/route.ts`

---

### Styled components look wrong

**Cause:** CSS not compiled or cascade issue  
**Fix:**
1. Hard refresh browser: `Ctrl+Shift+R` (not just `F5`)
2. Check DevTools → Styles tab
3. Verify Tailwind classes are applying
4. Check for conflicting styles in `globals.css`

---

## 🟢 General Questions

### How do I add a new page?

**Answer:**
```
Create: app/app/about/page.tsx

Content:
export default function About() {
  return <div>About page</div>
}

Then visit: http://localhost:3000/about
```

Route structure mirrors folder structure (Next.js App Router).

---

### How do I protect a page that only authenticated users can see?

**Answer:**
Use `ProtectedRoute` or check auth in your component:

```tsx
'use client'

import { useAuth } from '@/lib/auth-context'
import { redirect } from 'next/navigation'

export default function Dashboard() {
  const { user, loading } = useAuth()
  
  if (loading) return <div>Loading...</div>
  if (!user) redirect('/login')
  
  return <div>Dashboard (only logged in users)</div>
}
```

---

### How do I make an API call?

**Answer:**
```tsx
import axios from 'axios'

// In your component:
const response = await axios.post('/api/waitlist', {
  email: 'user@example.com'
})

console.log(response.data) // See result
```

---

### How do I add a new dependency?

**Answer:**
```powershell
npm install package-name

# For optional dependencies (like sharp):
npm install package-name --save-optional
```

Then import and use:
```tsx
import { functionName } from 'package-name'
```

---

### How do I change site colors?

**Answer:**
1. Edit `tailwind.config.ts`:
   ```ts
   theme: {
     colors: {
       primary: '#FF5C5C',
       // your colors
     }
   }
   ```
2. Use in components:
   ```tsx
   <button className="bg-primary text-white">
     Click me
   </button>
   ```

---

### How do I change fonts?

**Answer:**
In `app/layout.tsx`:
```tsx
import { Playfair_Display, Inter } from 'next/font/google'

const playfair = Playfair_Display({ subsets: ['latin'] })
const inter = Inter({ subsets: ['latin'] })

export default function RootLayout({ children }) {
  return (
    <html>
      <body className={inter.className}>
        {/* Or use playfair.className for headers */}
        {children}
      </body>
    </html>
  )
}
```

---

### How do I add analytics?

**Answer:**
Next.js integrates well with:
- **Google Analytics:** Install `@react-email/google-analytics`
- **Vercel Analytics:** Built-in (free on Vercel)
- **Plausible:** Privacy-friendly, paid
- **Fathom:** Privacy-friendly, paid

For Google Analytics:
1. Get tracking ID from [google.com/analytics](https://google.com/analytics)
2. Add to `layout.tsx`:
   ```tsx
   import { GoogleAnalytics } from '@next/third-parties/google'
   
   export default function RootLayout({ children }) {
     return (
       <>
         {children}
         <GoogleAnalytics gaId="G-XXXXXXXXXX" />
       </>
     )
   }
   ```

---

### How do I enable email confirmations?

**Answer:**
1. Supabase Dashboard → Auth → Providers
2. Toggle on "Confirm email"
3. Users now must click email link before logging in

Make sure your SMTP is configured:
- Auth → Email Templates → Check sender name
- If emails don't send, configure custom SMTP in Supabase

---

### How do I add more authentication methods (Google, GitHub)?

**Answer:**
1. Supabase Dashboard → Auth → Providers
2. Enable provider (Google, GitHub, etc.)
3. Add OAuth credentials from their developer console
4. Update your signup form to include buttons:

```tsx
<button onClick={() => signInWithGoogle()}>
  Sign in with Google
</button>
```

---

### How fast should the app be?

**Answer:**
Target Lighthouse scores:
- **Performance:** ≥80
- **Accessibility:** ≥90
- **Best Practices:** ≥90
- **SEO:** ≥90

Check with:
```powershell
npm install -g lighthouse
lighthouse http://localhost:3000 --view
```

---

### How do I make it work offline?

**Answer:**
Not recommended for a SaaS that requires authentication. But if needed:
- Use Service Workers for caching
- Libraries: `workbox`, `next-pwa`
- Not configured by default in this MVP

---

## 🔧 Development Questions

### Where do I put reusable components?

**Answer:**
```
components/
├── ui/              # Button, Input, Card (pure UI)
├── layout/          # Header, Footer, Sidebar
└── auth/            # LoginForm, RegisterForm
```

---

### How do I organize API routes?

**Answer:**
```
app/api/
├── waitlist/        # POST /api/waitlist
├── users/           # All user-related
│   ├── profile/
│   ├── settings/
└── businesses/      # All business-related
    ├── create/
    └── delete/
```

Each folder has a `route.ts` file.

---

### Should I use Server Components or Client Components?

**Answer:**
- **Server Components** (default): Faster, better for data fetching
- **Client Components** (add `'use client'`): For interactivity, hooks, state

Rule of thumb:
- Use server by default
- Use client only when you need interactivity
- Most forms and interactive elements = client

---

### How do I prevent infinite loops in useEffect?

**Answer:**
Always include proper dependency array:

```tsx
// ❌ Infinite loop - runs every render
useEffect(() => {
  fetchData()
})

// ✅ Correct - runs once on mount
useEffect(() => {
  fetchData()
}, [])

// ✅ Correct - runs when userId changes
useEffect(() => {
  fetchData(userId)
}, [userId])
```

---

### How do I handle errors gracefully?

**Answer:**
```tsx
try {
  const response = await axios.post('/api/waitlist', { email })
  console.log('Success:', response.data)
} catch (error) {
  console.error('Error:', error.response?.data?.message || error.message)
  // Show user-friendly error message
  setError('Failed to sign up. Please try again.')
}
```

---

## 📊 Database Questions

### How do I add a new database table?

**Answer:**
1. [app.supabase.com](https://app.supabase.com) → SQL Editor
2. Write SQL:
   ```sql
   CREATE TABLE businesses (
     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
     user_id UUID REFERENCES auth.users(id),
     name VARCHAR(255),
     created_at TIMESTAMPTZ DEFAULT NOW()
   );
   ```
3. Click "Execute"
4. Enable RLS if needed (Security → Policies)

---

### Do I need to manually manage CORS?

**Answer:**
No! Supabase handles CORS automatically for authenticated requests.

Just make sure:
1. Using Supabase client correctly
2. ANON key is in `.env.local`
3. RLS policies allow the operation

---

### How do I query the database from a server action?

**Answer:**
```tsx
// In server component
import { supabase } from '@/lib/supabase'

const { data, error } = await supabase
  .from('businesses')
  .select('*')
  .eq('user_id', userId)

if (error) console.error(error)
return data
```

---

## 🚀 Deployment Questions

### Does my app need a database?

**Answer:**
Yes, you're using Supabase. It's already configured and free tier is generous.

Supabase includes:
- PostgreSQL database
- User authentication
- Realtime subscriptions
- Free tier: 500MB storage, unlimited API calls

---

### What's the cheapest way to launch?

**Answer:**
**Free tier total cost:** $0/month

| Service | Cost | Tier |
|---------|------|------|
| Vercel | $0 | Free (500 deployments/mo) |
| Supabase | $0 | Free (500MB DB storage) |
| Domain* | $12/yr | Namecheap (.tg) |
| **TOTAL** | **$1/mo** | **Unlimited usage** |

*Domain optional—use vercel.app subdomain for free

---

### Can I use Supabase free tier in production?

**Answer:**
Yes! Free tier is surprisingly generous:
- ✅ Unlimited API calls
- ✅ 500MB database storage
- ✅ 50MB file storage
- ⚠️ Pauses after 1 week of inactivity

Upgrade to paid ($25/mo) when needed (more storage, guaranteed uptime, priority support).

---

### How often can I deploy?

**Answer:**
**Unlimited** with Vercel + GitHub!

```
Edit file → git push → Vercel auto-deploys
```

No deployment limits. Deploy as much as you want.

---

## 🎯 Performance Questions

### Why are my images slow?

**Answer:**
1. Images not optimized → Convert to WebP/AVIF:
   ```powershell
   npm install sharp --save-optional
   npm run optimize-images
   ```
2. Using `<img>` instead of `<Image>` → Use `<OptimizedImage>` instead
3. Images in root instead of `public/` → Move to public/images/optimized/
4. Missing width/height → Add dimensions:
   ```tsx
   <OptimizedImage
     src="/images/optimized/hero.webp"
     width={1200}
     height={600}
     alt="Hero"
   />
   ```

---

### Website is slow after deployment

**Answer:**
Check Vercel Analytics:
1. Lighthouse audit: `lighthouse https://yourdomain.com --view`
2. Look for:
   - Large images (convert to WebP/AVIF)
   - Unoptimized fonts (use `next/font`)
   - Slow API calls (optimize queries)
   - Rendering issues (use DevTools Profiler)

---

## ❓ Still Have Questions?

1. Check [README.md](README.md) — Project overview
2. See [SETUP_CHECKLIST.md](SETUP_CHECKLIST.md) — Installation help
3. Review [NEXT_STEPS.md](NEXT_STEPS.md) — Quick reference
4. Read official docs:
   - [Next.js Docs](https://nextjs.org/docs)
   - [Supabase Docs](https://supabase.com/docs)
   - [Tailwind Docs](https://tailwindcss.com/docs)

---

**Remember:** Stack Overflow, GitHub Discussions, and Discord communities are great for questions the docs don't cover. You're not alone! 🤝
