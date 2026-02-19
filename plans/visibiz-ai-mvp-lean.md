# Visibiz AI - MVP Lean Architecture (Solo Developer)

## Vue d'ensemble

Architecture simplifiée pour un lancement rapide avec un budget minimal. Focus sur les fonctionnalités essentielles qui apportent de la valeur aux PME togolaises.

---

## 1. Stack Technique Simplifiée

### Frontend
| Technologie | Pourquoi |
|-------------|----------|
| **Next.js 14** | SSR, SEO, déploiement gratuit sur Vercel |
| **Tailwind CSS** | Déjà utilisé, rapide à développer |
| **Zustand** | State management simple |
| **React Query** | Cache et fetch des données |

### Backend
| Technologie | Pourquoi |
|-------------|----------|
| **Supabase** | PostgreSQL + Auth + API REST + Temps réel gratuit |
| **Edge Functions** | Pour les tâches background (inclus dans Supabase) |

### Hébergement
| Service | Coût |
|---------|------|
| **Vercel** (Frontend) | Gratuit |
| **Supabase** (Backend + DB) | Gratuit (500MB DB, 1GB fichiers) |
| **Cloudflare R2** (Fichiers) | Gratuit (10GB) |

**Coût total mensuel: 0 FCFA** (au début)

---

## 2. Architecture Simplifiée

```mermaid
flowchart TB
    subgraph Client
        WebApp[Next.js sur Vercel]
    end

    subgraph Supabase
        Auth[Authentification]
        DB[(PostgreSQL)]
        API[REST API auto-générée]
        Realtime[WebSockets]
        Functions[Edge Functions]
    end

    subgraph External APIs
        WhatsApp[WhatsApp Business API]
        Facebook[Facebook Graph API]
    end

    subgraph Storage
        R2[Cloudflare R2]
    end

    WebApp --> Auth
    WebApp --> API
    WebApp --> Realtime
    
    API --> DB
    Functions --> DB
    Functions --> WhatsApp
    Functions --> Facebook
    
    WebApp --> R2
```

---

## 3. Base de Données Simplifiée

```sql
-- Tables principales (8 tables au lieu de 15+)

-- Utilisateurs (géré par Supabase Auth)
-- auth.users est automatique

-- Profils business
CREATE TABLE businesses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    slug TEXT UNIQUE,
    phone TEXT,
    city TEXT DEFAULT 'Lomé',
    plan TEXT DEFAULT 'free', -- free, start, growth
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Comptes sociaux connectés
CREATE TABLE social_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    platform TEXT NOT NULL, -- whatsapp, facebook
    account_id TEXT NOT NULL,
    account_name TEXT,
    access_token TEXT, -- chiffré
    refresh_token TEXT,
    token_expires_at TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Contacts/Prospects
CREATE TABLE contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    platform TEXT NOT NULL,
    external_id TEXT, -- ID sur la plateforme
    name TEXT,
    phone TEXT,
    notes TEXT,
    tags TEXT[], -- ['chaud', 'intéréssé produit X']
    last_contact_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Messages
CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    contact_id UUID REFERENCES contacts(id) ON DELETE CASCADE,
    platform TEXT NOT NULL,
    direction TEXT NOT NULL, -- inbound, outbound
    content TEXT,
    media_url TEXT,
    status TEXT DEFAULT 'sent', -- sent, delivered, read, failed
    sent_at TIMESTAMPTZ DEFAULT NOW()
);

-- Publications
CREATE TABLE posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    platform TEXT NOT NULL,
    content TEXT,
    media_url TEXT,
    status TEXT DEFAULT 'draft', -- draft, scheduled, published
    scheduled_at TIMESTAMPTZ,
    published_at TIMESTAMPTZ,
    external_id TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Analytics (simplifié)
CREATE TABLE daily_stats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    platform TEXT NOT NULL,
    messages_received INT DEFAULT 0,
    messages_sent INT DEFAULT 0,
    new_contacts INT DEFAULT 0,
    engagements INT DEFAULT 0,
    UNIQUE(business_id, date, platform)
);

-- Abonnements
CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    plan TEXT NOT NULL,
    status TEXT DEFAULT 'active',
    current_period_start TIMESTAMPTZ,
    current_period_end TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Paiements (simple)
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    amount_xof INT NOT NULL,
    provider TEXT NOT NULL, -- tmoney, flooz, manual
    reference TEXT,
    status TEXT DEFAULT 'pending',
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index pour performance
CREATE INDEX idx_contacts_business ON contacts(business_id);
CREATE INDEX idx_messages_business ON messages(business_id);
CREATE INDEX idx_messages_contact ON messages(contact_id);
CREATE INDEX idx_posts_business ON posts(business_id);
CREATE INDEX idx_daily_stats_business_date ON daily_stats(business_id, date);
```

---

## 4. Fonctionnalités MVP (Phase 1)

### Priorité 1 - Core (2-3 semaines)
- [x] Landing page (déjà fait)
- [ ] Authentification (Supabase - 1 jour)
- [ ] Création de business (1 jour)
- [ ] Dashboard basique (2 jours)
- [ ] Gestion contacts CRM simple (2 jours)

### Priorité 2 - WhatsApp (2 semaines)
- [ ] Connexion WhatsApp Business API (3 jours)
- [ ] Réception messages webhook (2 jours)
- [ ] Envoi messages (2 jours)
- [ ] Historique conversations (2 jours)
- [ ] Notifications temps réel (1 jour)

### Priorité 3 - Analytics (1 semaine)
- [ ] Stats quotidiennes (2 jours)
- [ ] Graphiques dashboard (2 jours)
- [ ] Export CSV (1 jour)

### Priorité 4 - Monétisation (1 semaine)
- [ ] Plans tarifaires UI (1 jour)
- [ ] Intégration paiement manuel (2 jours)
- [ ] Limitations par plan (2 jours)

**Total: 6-7 semaines pour MVP**

---

## 5. Intégration WhatsApp Simplifiée

```typescript
// Configuration WhatsApp Business API
const whatsappConfig = {
  phoneNumberId: process.env.WA_PHONE_NUMBER_ID,
  businessAccountId: process.env.WA_BUSINESS_ACCOUNT_ID,
  accessToken: process.env.WA_ACCESS_TOKEN,
  webhookVerifyToken: process.env.WA_VERIFY_TOKEN,
  appSecret: process.env.WA_APP_SECRET,
};

// Webhook pour recevoir les messages
// POST /api/webhooks/whatsapp
export async function handleWhatsAppWebhook(body: any) {
  const entry = body.entry?.[0];
  const change = entry?.changes?.[0];
  const message = change?.value?.messages?.[0];
  
  if (!message) return;
  
  // Extraire les infos
  const from = message.from; // Numéro de l'envoyeur
  const text = message.text?.body;
  const timestamp = new Date(parseInt(message.timestamp) * 1000);
  
  // Sauvegarder en DB
  await supabase.from('messages').insert({
    business_id: await getBusinessFromPhone(from),
    platform: 'whatsapp',
    direction: 'inbound',
    content: text,
    sent_at: timestamp,
    // ...
  });
  
  // Notifier en temps réel
  await supabase.channel('messages').send({
    type: 'broadcast',
    event: 'new_message',
    payload: { from, text },
  });
}

// Envoyer un message
export async function sendWhatsAppMessage(
  to: string, 
  text: string,
  businessId: string
) {
  const account = await getWhatsAppAccount(businessId);
  
  const response = await fetch(
    `https://graph.facebook.com/v18.0/${account.phone_number_id}/messages`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${account.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: to,
        type: 'text',
        text: { body: text },
      }),
    }
  );
  
  return response.json();
}
```

---

## 6. Paiement Simplifié (Manuel au début)

### Option 1: Paiement Manuel (MVP)
```
1. User sélectionne un plan
2. Affiche instructions de paiement:
   - T-Money: Envoyer X FCFA au numéro YYY
   - Flooz: Envoyer X FCFA au numéro ZZZ
3. User envoie screenshot/preuve
4. Admin valide manuellement dans un dashboard
5. Compte activé
```

### Option 2: Intégration T-Money (Plus tard)
```typescript
// Paiement T-Money simplifié
async function initiateTMoneyPayment(amount: number, phone: string) {
  // Générer une référence unique
  const reference = `VISI-${Date.now()}`;
  
  // Afficher instructions USSD à l'utilisateur
  return {
    reference,
    instructions: [
      `Composez *145*4#`,
      `Entrez le montant: ${amount} FCFA`,
      `Entrez le code marchand: VOTRE_CODE`,
      `Confirmez avec votre code secret`,
    ],
    ussdCode: `*145*4*${amount}*CODE#`,
  };
}

// Webhook pour confirmation (quand disponible)
async function handleTMoneyWebhook(payload: any) {
  // Vérifier et activer l'abonnement
  await activateSubscription(payload.reference);
}
```

---

## 7. Structure du Projet

```
visibiz-ai/
├── app/                    # Next.js App Router
│   ├── (auth)/
│   │   ├── login/
│   │   └── register/
│   ├── (dashboard)/
│   │   ├── dashboard/
│   │   ├── contacts/
│   │   ├── messages/
│   │   ├── posts/
│   │   └── settings/
│   ├── (marketing)/
│   │   ├── page.tsx       # Landing page
│   │   └── pricing/
│   └── api/
│       ├── webhooks/
│       │   └── whatsapp/
│       └── payments/
├── components/
│   ├── ui/                 # Composants réutilisables
│   └── dashboard/          # Composants dashboard
├── lib/
│   ├── supabase.ts        # Client Supabase
│   ├── whatsapp.ts        # Fonctions WhatsApp
│   └── utils.ts
├── types/
│   └── database.ts        # Types générés par Supabase
└── supabase/
    ├── migrations/        # Migrations SQL
    └── functions/         # Edge Functions
```

---

## 8. Plan de Lancement

### Semaine 1-2: Foundation
- Setup Supabase project
- Authentification
- Création business
- Dashboard basique

### Semaine 3-4: WhatsApp
- Webhook WhatsApp
- Réception/Envoi messages
- Liste contacts

### Semaine 5-6: Polish & Paiement
- UI/UX improvements
- Paiement manuel
- Tests avec 5-10 beta users

### Semaine 7: Lancement
- Déploiement production
- Marketing (WhatsApp groups, Facebook)
- Support client

---

## 9. Coûts Réels

### Développement (0 FCFA)
- Hébergement: Vercel Free + Supabase Free
- Domaine: ~10,000 FCFA/an (.com) ou gratuit (.vercel.app)

### WhatsApp Business API
- Messages entrants: Gratuit
- Messages sortants: ~15-50 FCFA/message (après 24h)
- Templates: Approuvés par Meta

### Croissance (quand vous avez des clients)
| Seuil | Action | Coût |
|-------|--------|------|
| 500MB DB | Upgrade Supabase Pro | $25/mois |
| 10k messages/mois | Optimiser | - |
| 100+ clients | Serveur dédié | $50-100/mois |

---

## 10. Fonctionnalités Reportées (Phase 2+)

- ❌ TikTok (API complexe, peu de PME l'utilisent)
- ❌ AI/ML avancé (coûteux, pas essentiel au début)
- ❌ Automatisations complexes
- ❌ Rapports PDF
- ❌ Multi-équipe
- ❌ API publique

---

## 11. Checklist de Lancement

### Technique
- [ ] Supabase configuré
- [ ] Authentification fonctionne
- [ ] WhatsApp webhook actif
- [ ] Dashboard responsive mobile
- [ ] Tests sur connexion 3G

### Business
- [ ] 3 plans définis (Free, Start 15k, Growth 35k)
- [ ] Process paiement manuel documenté
- [ ] CGV rédigées
- [ ] Support WhatsApp configuré

### Marketing
- [ ] Landing page optimisée
- [ ] Démo vidéo préparée
- [ ] Groupes Facebook/WhatsApp identifiés
- [ ] 10 beta users prêts

---

## 12. Prochaines Étapes Immédiates

1. **Créer compte Supabase** (5 min)
2. **Setup projet Next.js** avec les credentials (30 min)
3. **Créer tables SQL** dans Supabase (30 min)
4. **Implémenter auth** (2h)
5. **Dashboard basique** (4h)

**Vous pouvez avoir un prototype fonctionnel en 1-2 jours de travail.**

---

*Document optimisé pour un solo developer avec budget limité.*
*Focus: Livrer de la valeur rapidement, itérer ensuite.*
