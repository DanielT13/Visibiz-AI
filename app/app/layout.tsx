import type { Metadata } from 'next'
import './globals.css'
import { AuthProvider } from '@/lib/auth-context'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseOrigin = (() => {
  if (!supabaseUrl) return null
  try { return new URL(supabaseUrl).origin } catch { return null }
})()

export const metadata: Metadata = {
  title: 'Visibiz AI - Social Commerce Management',
  description: 'Gerez WhatsApp, Facebook et TikTok - Spécialisé pour PME togolaises',
  keywords: 'WhatsApp, Facebook, TikTok, CRM, Social Commerce, Togo',
  openGraph: {
    title: 'Visibiz AI',
    description: 'Gérez vos réseaux sociaux et convertissez les followers en clients',
    url: 'http://localhost:3000',
    siteName: 'Visibiz AI',
    images: [
      {
        url: '/images/optimized/placeholder.svg',
        width: 1200,
        height: 630,
      },
    ],
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="fr">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#0ea5e9" />
        <link rel="canonical" href="http://localhost:3000" />
        {/* Performance: preconnect to common font hosts and Supabase */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {supabaseOrigin ? <link rel="preconnect" href={supabaseOrigin} /> : null}
        <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Organization",
          "name": "Visibiz AI",
          "url": "http://localhost:3000",
          "sameAs": ["https://www.facebook.com/", "https://www.instagram.com/"]
        })}} />
      </head>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 bg-white text-blue-700 px-3 py-2 rounded-md shadow-md">Aller au contenu</a>
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  )
}
