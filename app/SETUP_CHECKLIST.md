# Local Setup Checklist

Complete the following steps on your local machine to finish the Visibiz AI MVP.

## Phase 1: Verify Prerequisites ✅

- [ ] Node.js 18+ installed: `node --version`
- [ ] npm installed: `npm --version`
- [ ] VS Code with Pylance extension (optional)
- [ ] Git (optional, for version control)

## Phase 2: Project Installation

```powershell
cd C:\Users\User\Desktop\slm\app

# Install dependencies
npm install

# Verify all packages installed
npm list
```

Expected output: No errors, all core dependencies present (react, next, supabase, tailwindcss, etc.)

## Phase 3: Environment & Configuration ✅

- [ ] `.env.local` exists with Supabase credentials
- [ ] Run verification script:
  ```powershell
  node tools/verify-setup.js
  ```
- [ ] Review output (should show all checks ✓)

## Phase 4: Image Optimization (Optional but Recommended)

**4.1 Install optional dependencies:**
```powershell
npm install sharp --save-optional
```

**4.2 Prepare assets:**
```powershell
# Create and add images
mkdir assets\images
# (Place your JPG/PNG/SVG files here)
```

**4.3 Convert images:**
```powershell
npm run optimize-images
# Output: public/images/optimized/
```

**4.4 Preview JSX replacements:**
```powershell
npm run replace-imgs-preview
# Generates .preview files next to source files
```

**4.5 Review and apply (if satisfied):**
```powershell
npm run replace-imgs
```

## Phase 5: Development & Testing

**5.1 Start dev server:**
```powershell
npm run dev
# Opens at http://localhost:3000
```

**5.2 Test key flows:**
- [ ] Landing page loads
- [ ] Waitlist form works: enter email, submit
- [ ] Register: create account with password
- [ ] Login: sign in with created account
- [ ] Dashboard: view protected area (redirects if not logged in)
- [ ] Forgot password: request reset

**5.3 Check browser console:**
- [ ] No errors (red messages)
- [ ] No critical warnings (orange)

## Phase 6: Build Verification

```powershell
npm run build
```

Expected output:  
```
✓ Compiled successfully
```

If successful:
```powershell
npm run start
# Test at http://localhost:3000
```

## Phase 7: Performance Audit (Optional)

**7.1 Install Lighthouse CLI (if not already installed):**
```powershell
npm install -g lighthouse
```

**7.2 Run audit with Next.js dev server running:**

In another terminal (keep dev server running):
```powershell
lighthouse http://localhost:3000 --view
```

**7.3 Review results:**
- [ ] Performance score (target: 80+)
- [ ] Accessibility score (target: 90+)
- [ ] Best Practices score (target: 90+)
- [ ] SEO score (target: 90+)

**7.4 Common improvements:**
- Ensure hero image is in `public/images/optimized/`
- Verify `<OptimizedImage>` is used instead of `<img>`
- Check for Core Web Vitals warnings

## Phase 8: Final Checks

- [ ] No console errors when navigating
- [ ] All routes load: /, /login, /register, /dashboard
- [ ] Auth flow complete: signup → login → dashboard → logout
- [ ] Responsive on mobile (use Dev Tools device emulation)
- [ ] Build completes without errors

## Phase 9: Deployment Ready (Optional)

When ready to deploy:

```powershell
# Final build
npm run build

# Test production build locally
npm run start

# Follow Vercel/hosting deployment guide
```

---

## Quick Reference Commands

| Command | Purpose |
|---------|---------|
| `npm run dev` | Start development server |
| `npm run build` | Create production build |
| `npm run start` | Run production build locally |
| `npm run lint` | Check code quality |
| `npm run optimize-images` | Convert images to WebP/AVIF |
| `npm run replace-imgs-preview` | Preview JSX replacements |
| `npm run replace-imgs` | Apply JSX replacements |
| `node tools/verify-setup.js` | Verify project configuration |

---

## Troubleshooting

**Build fails with "Cannot find module 'sharp'"**
→ Run `npm install sharp --save-optional`

**Images not converting**
→ Ensure `assets/images/` exists and contains JPG/PNG/SVG files
→ Check `public/images/optimized/` for output

**Port 3000 already in use**
→ Run on different port: `npm run dev -- -p 3001`

**Supabase connection fails**
→ Verify `.env.local` has correct `NEXT_PUBLIC_SUPABASE_URL` and key
→ Check Supabase project is active

**Auth not working**
→ Visit Supabase dashboard → Authentication → Providers
→ Ensure "Email" provider is enabled
→ Check RLS policies if using disabled RLS (dev mode)

---

## Next Steps After Completion

1. ✅ Test all flows locally
2. ✅ Run Lighthouse audit and note scores
3. ✅ Deploy to Vercel/hosting of choice
4. ✅ Set up custom domain
5. ✅ Enable email confirmations in Supabase (production)
6. ✅ Set up Analytics/Monitoring

---

**Questions?** Refer to:
- [Next.js Docs](https://nextjs.org/docs)
- [Supabase Docs](https://supabase.com/docs)
- [Tailwind Docs](https://tailwindcss.com/docs)
- [tools/IMAGE_WORKFLOW.md](tools/IMAGE_WORKFLOW.md) for image optimization
