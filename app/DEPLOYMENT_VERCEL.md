# Deploying to Vercel

Get your Visibiz AI MVP live in production in minutes.

## Why Vercel?

- 🚀 **Instant deployments** — Push to GitHub → Auto-deploy
- 🔄 **Preview URLs** — Test before going live
- 📊 **Analytics** — Track performance & usage
- 🌍 **Global CDN** — Fast everywhere
- 🆓 **Free tier** — Includes generous limits
- ⚡ **Next.js optimized** — Made by same team

## Prerequisites

1. GitHub account ([github.com](https://github.com))
2. Vercel account (free at [vercel.com](https://vercel.com))
3. Supabase project already set up (already done ✅)

## Step 1: Push Code to GitHub

### 1.1 Create GitHub Repository

1. Go to [github.com/new](https://github.com/new)
2. Name: `visibiz-ai`
3. Description: "SaaS MVP for Togolese SMEs"
4. **Private** (recommended to hide credentials initially)
5. Click "Create Repository"

### 1.2 Initialize Git & Push

```powershell
cd C:\Users\User\Desktop\slm\app

# Initialize git (if not already initialized)
git init
git add .

# Create .gitignore to exclude sensitive files
# (Usually created by Next.js, but verify it includes:)
# .env.local
# node_modules/
# .next/
# out/
# dist/

git commit -m "Initial commit: Visibiz AI MVP"

# Add remote (replace YOUR_USERNAME and repo name)
git remote add origin https://github.com/YOUR_USERNAME/visibiz-ai.git

# Create main branch and push
git branch -M main
git push -u origin main
```

✅ Your code is now on GitHub!

## Step 2: Connect Vercel to GitHub

### 2.1 Import Project

1. Go to [vercel.com/new](https://vercel.com/new)
2. Click "Import Project"
3. Paste GitHub URL: `https://github.com/YOUR_USERNAME/visibiz-ai`
4. Click "Continue"

### 2.2 Configure Project

**Personal Account** (or team if preferred):
- Leave default settings
- Click "Create" (Vercel will auto-detect Next.js)

**Root Directory:**
- Should auto-detect as `app/` (or set manually if needed)

### 2.3 Environment Variables

This is **critical**. Add your Supabase credentials:

On the "Environment Variables" section, add:

```
NEXT_PUBLIC_SUPABASE_URL = https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY = your-anon-key-here
NEXT_PUBLIC_APP_URL = https://your-domain.vercel.app
```

Get these from:
1. [app.supabase.com](https://app.supabase.com) → Your Project
2. Settings → API
3. Copy `Project URL` and `anon` key

**IMPORTANT:** When ready for production, also update Supabase:
- Auth → Providers → Add your Vercel domain to allowed URLs

### 2.4 Deploy

Click **"Deploy"** button. 

⏳ Vercel will:
- Build your Next.js app
- Run optimizations
- Deploy to global CDN
- Provide URL: `https://visibiz-ai.vercel.app` (or your custom name)

**Success!** Your app is live! 🎉

---

## Step 3: Set Custom Domain (Optional)

### 3.1 Add Domain

1. In Vercel Dashboard → Settings → Domains
2. Click "Add Domain"
3. Enter your domain (e.g., `visibiz.tg`)
4. Add DNS records (Vercel shows exact instructions)

### 3.2 Update Supabase

In Supabase:
1. Auth → Providers
2. Add your new domain to Site URL and Redirect URLs
3. Example:
   - Site URL: `https://visibiz.tg`
   - Redirect URL: `https://visibiz.tg/auth/callback`

---

## Step 4: Update Supabase Auth Settings

### 4.1 Add Vercel URL to Auth

This is **essential** for auth to work in production:

1. Go to [app.supabase.com](https://app.supabase.com) → Your Project
2. Auth → Providers → Email
3. Scroll to "Site URL" and set to your Vercel URL:
   - Development: `http://localhost:3000`
   - Production: `https://your-app.vercel.app`

### 4.2 Enable Passwordless Login (Optional)

Want no-password auth? In Supabase Auth → Providers:
- Enable "Magic Link"
- Users click email link instead of typing passwords

---

## Step 5: Enable Email Confirmations (Optional)

For production security:

1. Supabase → Auth → Providers → Email
2. Toggle on "Confirm email"
3. Email confirmations now required for signup

**Note:** Verify your Supabase SMTP settings are configured for sending emails.

---

## Step 6: Set Up GitHub Integration (Continuous Deployment)

**Automatic deploys on every push!**

Vercel auto-configured this when you imported. Now:

```powershell
# Make changes locally
# Commit and push to GitHub
git add .
git commit -m "Add new feature"
git push origin main

# Watch Vercel automatically:
# 1. Build your app
# 2. Run tests
# 3. Deploy to production
```

Monitor at [vercel.com/dashboard](https://vercel.com/dashboard)

---

## Step 7: Preview URLs for Testing

Every pull request gets a preview URL:

```
Pull Request → Vercel Bot comments → "Visit Preview"
```

This lets you:
- Test changes before merging
- Share with team/stakeholders
- Verify responsive design

---

## Monitoring & Analytics

### View Deployment Logs

1. Vercel Dashboard → Project
2. Click deployment
3. Logs tab shows build & runtime info

### Check Performance

1. Analytics tab (shows page load times, traffic)
2. Real Experience Score (Core Web Vitals)

### Error Tracking

Errors appear in:
- Logs tab (build/deploy errors)
- Browser DevTools when deployment is live

---

## Troubleshooting Deployment

### "Build failed"
→ Check **Logs** tab in Vercel for exact error
→ Common: missing `.env` variables
→ Fix: Verify all environment variables in Vercel Settings → Environment Variables

### "Auth not working"
→ Add Vercel URL to Supabase Auth → Site URL
→ Example: `https://visibiz-ai.vercel.app`
→ Also add to Redirect URLs

### "Images not loading"
→ Check images in `public/images/optimized/`
→ Verify paths in components (should start with `/`)
→ Example: `src="/images/optimized/hero.webp"`

### "Database connection timeout"
→ Supabase project may be paused (free tier)
→ Visit [app.supabase.com](https://app.supabase.com) and wake it up
→ Or upgrade to paid plan

### "Port in use" error during local testing
→ This doesn't affect Vercel (different environment)
→ Local workaround: `npm run dev -- -p 3001`

---

## Production Checklist

Before going fully live, verify:

- [ ] Auth works end-to-end (signup → login → logout)
- [ ] Waitlist API captures emails
- [ ] Dashboard loads correctly
- [ ] No console errors (browser F12)
- [ ] Responsive on mobile (DevTools)
- [ ] Images load and display
- [ ] Performance audit ≥80 (optional)
- [ ] Custom domain DNS configured (if using custom domain)
- [ ] Email confirmations working (if enabled)

---

## Next: Custom Domain

When ready, add your own domain:

### Option A: Nameserver-based (Recommended)
1. Buy domain (GoDaddy, Namecheap, etc.)
2. Vercel → Settings → Domains
3. Vercel shows exact nameserver configuration
4. Update domain registrar nameservers
5. Wait 24-48 hours for propagation

### Option B: CNAME Record
1. Add CNAME record at your registrar
2. Point to: `cname.vercel-dns.com`
3. Faster than nameserver change

---

## Advanced: Environment Management

### Separate Environments

Create different `.env` for each stage:

```
.env.local        # Local development
.env.production   # Production (Vercel)
```

In Vercel, set environment variables per branch:
1. Settings → Environment Variables
2. Select preview/production
3. Add branch-specific overrides

---

## Monitoring Production

### Set Up Alerts (Optional)

Never miss issues! Set up:
- Vercel Alerts (check Vercel dashboard)
- Sentry error tracking (free tier available)
- UptimeRobot (uptime monitoring)

---

## Scaling (When You Grow)

When you outgrow the free tier:

| Component | Upgrade Path |
|-----------|--------------|
| **Vercel** | Pro plan ($20/mo) - More builds, analytics |
| **Supabase** | Paid plan ($25/mo+) - More DB storage, connections |
| **Domain** | Any registrar ($10-15/yr) |

Total cost: ~$35-50/month for production-grade SaaS.

---

## Quick Reference Commands

```powershell
# Local development
npm run dev                 # Start on http://localhost:3000

# Before committing to GitHub
npm run build              # Verify it builds
npm run lint               # Check code
git add .
git commit -m "your message"
git push origin main

# Vercel will auto-deploy!

# Check deployment status
# Visit: https://vercel.com/dashboard
```

---

## Success Indicators

When your deployment is successful:

✅ Vercel shows "Ready" (green checkmark)  
✅ Visiting deployment URL loads landing page  
✅ Auth flow works (signup → login)  
✅ No errors in browser console (F12)  
✅ Responsive on mobile (DevTools)  
✅ Images load correctly  

---

## Next Steps After Deployment

1. **Share with users** — Send deployment URL
2. **Monitor** — Watch Vercel Analytics for traffic
3. **Iterate** — Push updates via `git push`
4. **Grow** — Add features based on user feedback
5. **Scale** — Upgrade Vercel/Supabase as needed

---

## Need Help?

- **Vercel Docs:** https://vercel.com/docs
- **Next.js Deployment:** https://nextjs.org/docs/deployment
- **Supabase Guide:** https://supabase.com/docs/guides/hosting/vercel
- **This Project:** See SETUP_CHECKLIST.md

---

**Your MVP is production-ready!** Push it live and start getting users. 🚀
