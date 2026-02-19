# Visibiz AI - SaaS MVP for Togolese SMEs

A modern, performance-optimized SaaS platform built with Next.js 14, React, TypeScript, Tailwind CSS, and Supabase. Designed for African small and medium enterprises (SMEs) to leverage AI for social commerce.

**Status:** ✅ MVP Complete & Ready for Testing

## 🚀 Quick Start (5 minutes)

### Prerequisites
- Node.js 18+ ([Download](https://nodejs.org))
- npm 8+
- Supabase account ([Sign up free](https://supabase.com))

### Installation

```powershell
# Navigate to project
cd c:\Users\User\Desktop\slm\app

# Install dependencies
npm install

# Verify setup
npm run verify

# Start development server
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) — you're live!

## ✨ Core Features

- **Authentication** — Sign up, login, forgot password, secure sessions
- **Landing Page** — Hero, features, pricing, FAQ, email waitlist
- **Protected Dashboard** — View stats, manage profile
- **API Endpoints** — Waitlist capture, extensible for business ops
- **Mobile Responsive** — Mobile-first design, tested on all devices
- **Performance Optimized** — Image optimization, lazy loading, fast loading
- **Accessibility** — WCAG 2.1 compliant, keyboard nav, screen readers
- **Production Ready** — TypeScript, error handling, environment config

## 📁 Project Layout

```
app/
├── app/                         # Next.js App Router
│   ├── (auth)/                  # Auth routes group
│   │   ├── login/page.tsx
│   │   ├── register/page.tsx
│   │   ├── forgot-password/page.tsx
│   │   └── reset-password/page.tsx
│   ├── (dashboard)/             # Protected routes group
│   │   └── dashboard/page.tsx
│   ├── api/                     # API routes
│   │   └── waitlist/route.ts
│   ├── layout.tsx               # Root layout + metadata
│   ├── page.tsx                 # Landing page
│   └── globals.css              # Global styles + animations
├── components/
│   ├── auth/                    # LoginForm, RegisterForm, etc.
│   ├── layout/                  # Header, Footer
│   └── ui/                      # OptimizedImage, reusable UI
├── lib/
│   ├── auth-context.tsx         # Supabase auth provider
│   ├── supabase.ts              # Supabase client setup
│   └── validators/              # Zod validation schemas
├── public/
│   └── images/optimized/        # Optimized images (WebP/AVIF)
├── tools/
│   ├── convert-images.js        # Image → WebP/AVIF converter
│   ├── replace-imgs.js          # Auto JSX replacer
│   ├── replace-imgs-preview.js  # Safe preview generator
│   ├── verify-setup.js          # Setup validator
│   ├── README.md                # Image tools guide
│   └── IMAGE_WORKFLOW.md        # Detailed image workflow
├── next.config.js               # Next.js config (image formats)
├── tailwind.config.ts           # Tailwind customization
├── tsconfig.json                # TypeScript config
├── .env.local                   # Supabase credentials (NOT in git)
├── SETUP_CHECKLIST.md           # Step-by-step setup guide
└── package.json
```

## 🛠️ NPM Scripts

```bash
npm run dev                    # Start dev server @ http://localhost:3000
npm run build                  # Build for production
npm run start                  # Run production build
npm run lint                   # Check code quality
npm run verify                 # Verify project setup ✓
npm run optimize-images        # Convert images to WebP/AVIF
npm run replace-imgs-preview   # Preview JSX changes (safe)
npm run replace-imgs           # Apply JSX changes (destructive)
```

## 🔐 Environment Configuration

Create `.env.local` in `app/` (never commit):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

**Get your credentials:**
1. Visit [app.supabase.com](https://app.supabase.com)
2. Select your project
3. Go to Settings → API
4. Copy **Project URL** and **anon** key
5. Paste into `.env.local`

## 📸 Image Optimization (Optional but Recommended)

Convert images to modern formats for 30-40% file size reduction.

```powershell
# Install optional sharp library
npm install sharp --save-optional

# Create assets folder
mkdir assets\images
# (Place your JPG/PNG/SVG files here)

# Convert to WebP/AVIF
npm run optimize-images
# Output: public/images/optimized/

# Preview JSX replacements
npm run replace-imgs-preview
# Review .preview files next to source files

# Apply replacements
npm run replace-imgs
# ✓ <img> tags → <OptimizedImage> components
# ✓ Injected width/height props
# ✓ Converted class → className
```

See [tools/IMAGE_WORKFLOW.md](tools/IMAGE_WORKFLOW.md) for complete guide.

## 🧪 Testing the App

### 1️⃣ Manual Flow Test
1. Open http://localhost:3000
2. **Waitlist** — Submit email signup
3. **Register** — Create account with email & password
4. **Login** — Use registered credentials
5. **Dashboard** — View protected page
6. **Logout** — Return to home
7. **Forgot Password** — Request reset (if configured)

### 2️⃣ Check Browser Console
- Open **DevTools** (F12) → Console
- ❌ No red errors
- ⚠️ Only expected warnings

### 3️⃣ Lighthouse Performance Audit
```powershell
# Install Lighthouse (one-time)
npm install -g lighthouse

# Run audit (with dev server running)
lighthouse http://localhost:3000 --view

# Target scores:
# Performance: ≥80    ✓
# Accessibility: ≥90  ✓
# Best Practices: ≥90 ✓
# SEO: ≥90           ✓
```

### 4️⃣ Responsive Testing
- Use DevTools device toolbar (Shift+Ctrl+M)
- Test on: iPhone 12, iPad, Desktop
- Verify: layout, touch targets, readability

## 🔗 Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | [Next.js 14](https://nextjs.org) (React 18) |
| **Language** | [TypeScript](https://www.typescriptlang.org) 5+ |
| **Styling** | [Tailwind CSS 3](https://tailwindcss.com) + Custom CSS |
| **Database** | [Supabase](https://supabase.com) (PostgreSQL) |
| **Auth** | Supabase Auth (email/password) |
| **Forms** | [react-hook-form](https://react-hook-form.com) + [Zod](https://zod.dev) |
| **State** | [Zustand](https://zustand.pmnd.dev) (lightweight) |
| **HTTP** | [Axios](https://axios-http.com) / [Fetch API](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API) |
| **Images** | [Sharp](https://sharp.pixelplumbing.com) (optimization), [Next.js Image](https://nextjs.org/docs/app/api-reference/components/image) |

## 🌍 Deployment

### Vercel (Recommended)
Push to GitHub → Auto-deploys to Vercel

```powershell
npm install -g vercel
vercel login
vercel link
vercel deploy --prod
```

### Other Platforms
- **Netlify** — Git push → auto-deploy
- **Railway** — Docker containers
- **AWS Amplify** — Managed Next.js
- **Self-hosted** — Docker, VPS, etc.

**Important:** After deployment, add your domain to Supabase Auth → Providers

## 📚 Documentation

- **[SETUP_CHECKLIST.md](SETUP_CHECKLIST.md)** — Complete phase-by-phase setup & testing guide
- **[tools/IMAGE_WORKFLOW.md](tools/IMAGE_WORKFLOW.md)** — Detailed image optimization walkthrough
- **[tools/README.md](tools/README.md)** — Quick image tools reference
- **[Next.js Docs](https://nextjs.org/docs)** — Framework documentation
- **[Supabase Docs](https://supabase.com/docs)** — Database & auth
- **[Tailwind CSS](https://tailwindcss.com/docs)** — Styling framework

## ✨ Features Roadmap

### ✅ Implemented
- Authentication (signup/login/forgot)
- Landing page with hero & waitlist
- Protected dashboard
- Responsive design
- Image optimization tooling
- Performance & accessibility optimizations

### 🔄 Ready to Build
- Business creation/edit/delete CRUD
- User profile management
- AI-powered recommendations
- Social media integration (WhatsApp, FB, TikTok)
- Analytics dashboard
- Email notifications
- Two-factor authentication
- API documentation

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| `npm not found` | Install Node.js from https://nodejs.org |
| Port 3000 in use | `npm run dev -- -p 3001` |
| Cannot find sharp | `npm install sharp --save-optional` |
| Supabase connection fails | Check `.env.local` credentials in Supabase dashboard |
| Auth not working | Verify email provider enabled in Supabase Auth |
| Images not loading | Check `public/images/optimized/` exists, browser console for 404s |
| Build fails | Run `npm install` again, clear `.next` folder |

## 🤝 Contributing

Found issues? Want to improve?
1. Create a branch: `git checkout -b feature/my-feature`
2. Make changes
3. Test: `npm run build && npm run start`
4. Push and create PR

## 📞 Support

1. Check [SETUP_CHECKLIST.md](SETUP_CHECKLIST.md) for step-by-step help
2. See error messages in browser console (F12)
3. Review Supabase logs in dashboard
4. Refer to official docs (links above)

---

**Built with ❤️ for African SMEs**  
**Version:** 0.1.0 (MVP)  
**Last Updated:** February 13, 2026


### 3. Créer les tables dans Supabase

Aller dans l'onglet "SQL Editor" et exécuter le contenu du fichier `supabase/migrations/001_initial_schema.sql` (à créer)

### 4. Lancer le serveur de développement

```bash
npm run dev
```

L'app est maintenant disponible sur http://localhost:3000

## 📁 Structure du Projet

```
app/
├── app/
│   ├── layout.tsx              # Layout principal
│   ├── page.tsx                # Landing page + Waitlist
│   ├── globals.css             # Styles globaux
│   └── api/                    # API routes
│       └── webhooks/
├── components/
│   ├── forms/
│   │   └── WaitlistForm.tsx   # Formulaire waitlist
│   └── layout/
│       ├── Header.tsx          # Navigation
│       └── Footer.tsx          # Pied de page
├── lib/
│   └── (à créer)               # Utilitaires, clients API
├── types/
│   └── (à créer)               # Types TypeScript
├── public/                     # Assets statiques
├── .env.example                # Variables d'environnement (template)
├── package.json                # Dépendances
├── next.config.js              # Config Next.js
├── tailwind.config.js          # Config Tailwind
└── tsconfig.json               # Config TypeScript
```

## 🎯 Roadmap du Développement

### Phase 0 (FAIT): Landing Page + Waitlist
- ✅ Landing page attrayante
- ✅ Formulaire waitlist validé
- [ ] Envoyer emails de confirmation

### Phase 1 (À faire): Auth + Dashboard
- [ ] Supabase Auth (email/password)
- [ ] Créer profil business
- [ ] Dashboard basique
- **Temps estimé**: 5-7 jours

### Phase 2 (À faire): WhatsApp
- [ ] Intégration WhatsApp webhook
- [ ] Réception/envoi messages
- [ ] Liste conversations
- **Temps estimé**: 10-14 jours

### Phase 3 (À faire): CRM + Paiement
- [ ] Gestion contacts (CRUD)
- [ ] Tags et segments
- [ ] Intégration T-Money (manuel d'abord)
- **Temps estimé**: 7-10 jours

### Phase 4 (À faire): Analytics
- [ ] Statistiques quotidiennes
- [ ] Graphiques dashboard
- [ ] Export CSV
- **Temps estimé**: 5-7 jours

## 🛠️ Tech Stack Détaillé

### Frontend
- **Next.js 14**: Framework React moderne
- **Tailwind CSS**: Design haute productivité
- **TypeScript**: Typage statique
- **React Hook Form**: Gestion formulaires
- **Zod**: Validation schémas

### Backend / Database
- **Supabase**: PostgreSQL + Auth + Realtime
- **Prisma** (optionnel): ORM pour queries complexes
- **Node.js**: Runtime

### Services Externes
- **Vercel**: Hosting (gratuit)
- **Cloudflare R2**: Stockage fichiers (optionnel)
- **SendGrid**: Email (optionnel)

## 📝 Configuration Supabase Requise

Tables à créer (voir `supabase/migrations/001_initial_schema.sql`):

1. `profiles` - Profils utilisateurs
2. `businesses` - Entreprises/boutiques
3. `social_accounts` - Comptes WhatsApp/Facebook
4. `contacts` - Prospects/Clients
5. `messages` - Historique messages
6. `posts` - Publications
7. `subscriptions` - Abonnements plans
8. `payments` - Enregistrements paiements

## 🔐 Variables d'Environnement

```
NEXT_PUBLIC_SUPABASE_URL          # URL du projet Supabase
NEXT_PUBLIC_SUPABASE_ANON_KEY     # Clé publique Supabase
SUPABASE_SERVICE_ROLE_KEY         # Clé service (pour API routes)
```

## 📱 Design Responsive

Le projet est 100% mobile-first:
- Desktop first approach
- Images responsive
- Navigation mobile optimisée
- Formulaires tactiles

## 🧪 Tester Localement

```bash
# Dev server
npm run dev

# Build production
npm run build
npm start

# Linter
npm run lint
```

## 🚀 Déploiement

### Sur Vercel (Gratuit)

1. Connecter repo GitHub à Vercel
2. Ajouter variables d'environnement
3. Deploy automatique à chaque push

```bash
git push origin main  # Auto-deploy sur Vercel
```

### Base de données Supabase

Pas de déploiement nécessaire - tout est géré dans le cloud.

## 📞 Support & Contact

- Email: hello@visibiz.ai
- WhatsApp: À configurer
- GitHub Issues: Rapporter bugs

## 📄 License

MIT

---

**Créé pour les PME du Togo 🇹🇬**
