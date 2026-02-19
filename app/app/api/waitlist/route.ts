import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

const waitlistSchema = z.object({
  email: z.string().email('Email invalide'),
  businessName: z.string().min(2, 'Nom trop court').max(100, 'Nom trop long'),
  whatsappNumber: z.string().min(8, 'Numéro invalide').max(20, 'Numéro invalide'),
  businessType: z.string().min(1, 'Type requis'),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Validate with Zod
    const result = waitlistSchema.safeParse(body)
    if (!result.success) {
      const firstError = result.error.errors[0]
      return NextResponse.json(
        { error: firstError.message },
        { status: 400 }
      )
    }

    const data = result.data

    // Use service role key for server-side API route (bypasses RLS)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl || !supabaseServiceKey) {
      console.error('Missing Supabase environment variables in waitlist API')
      return NextResponse.json(
        { error: 'Configuration serveur manquante' },
        { status: 500 }
      )
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { error } = await supabase
      .from('waitlist')
      .insert({
        email: data.email,
        business_name: data.businessName,
        whatsapp_number: data.whatsappNumber,
        business_type: data.businessType,
        status: 'pending',
      })
      .select()

    if (error) {
      console.error('Supabase waitlist error:', error)

      // Return generic message — don't leak DB error details
      if (error.code === '23505') {
        return NextResponse.json(
          { error: 'Cette adresse email est déjà inscrite.' },
          { status: 409 }
        )
      }

      return NextResponse.json(
        { error: 'Impossible de compléter l\'inscription. Réessayez.' },
        { status: 500 }
      )
    }

    return NextResponse.json(
      { success: true, message: 'Inscription réussie!' },
      { status: 201 }
    )

  } catch (error) {
    console.error('Waitlist API error:', error)
    return NextResponse.json(
      { error: 'Erreur serveur' },
      { status: 500 }
    )
  }
}
