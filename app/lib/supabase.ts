import { createBrowserClient } from '@supabase/ssr'

let supabaseInstance: ReturnType<typeof createBrowserClient> | null = null

export function createClient() {
  // Only create once per browser session
  if (typeof window === 'undefined') {
    // Server-side: this should not be used on server
    // Use createServerClient from middleware instead
    throw new Error('createClient() should only be used on the client side')
  }

  // Browser-side: reuse singleton with cookie-based session
  if (!supabaseInstance) {
    supabaseInstance = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
  }

  return supabaseInstance
}

export default createClient
