'use client'

import { useState, FormEvent, ChangeEvent, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { z } from 'zod'
import { createClient } from '@/lib/supabase'

const ResetPasswordSchema = z.object({
  password: z.string().min(6, 'Minimum 6 caracteres'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Les mots de passe ne correspondent pas',
  path: ['confirmPassword'],
})

const RECOVERY_HASH_PATTERNS = ['type=recovery', 'access_token=']

function hasRecoveryParamsInHash() {
  if (typeof window === 'undefined') {
    return false
  }

  const hash = window.location.hash || ''
  return RECOVERY_HASH_PATTERNS.some(pattern => hash.includes(pattern))
}

type ResetPasswordFormData = z.infer<typeof ResetPasswordSchema>

export default function ResetPasswordForm() {
  const router = useRouter()
  const [sessionReady, setSessionReady] = useState(false)
  const [hasSession, setHasSession] = useState(false)

  const [formData, setFormData] = useState<ResetPasswordFormData>({
    password: '',
    confirmPassword: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    let mounted = true
    let retryTimer: ReturnType<typeof setTimeout> | undefined

    const markReady = (sessionExists: boolean) => {
      if (!mounted) return
      setHasSession(sessionExists)
      setSessionReady(true)
    }

    // A reset link can take a short moment to exchange hash tokens into a session.
    const checkSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession()

        if (session) {
          markReady(true)
          return
        }

        if (hasRecoveryParamsInHash()) {
          retryTimer = setTimeout(async () => {
            try {
              const { data: { session: delayedSession } } = await supabase.auth.getSession()
              markReady(Boolean(delayedSession))
            } catch {
              markReady(false)
            }
          }, 900)
          return
        }

        markReady(false)
      } catch {
        markReady(false)
      }
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event: string, session: { user: { id: string } | null } | null) => {
      if (!mounted) return
      if (event === 'PASSWORD_RECOVERY' || Boolean(session)) {
        setHasSession(true)
        setSessionReady(true)
      }
    })

    checkSession()

    return () => {
      mounted = false
      if (retryTimer) {
        clearTimeout(retryTimer)
      }
      subscription.unsubscribe()
    }
  }, [])

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }))
    }
    if (submitError) {
      setSubmitError('')
    }
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    setErrors({})
    setSubmitError('')

    try {
      if (!hasSession) {
        throw new Error('Session de reinitialisation introuvable. Demandez un nouveau lien.')
      }

      const validated = ResetPasswordSchema.parse(formData)
      const supabase = createClient()
      const { error } = await supabase.auth.updateUser({ password: validated.password })

      if (error) throw error

      setSuccess(true)
      setTimeout(() => {
        router.push('/login')
      }, 2000)
    } catch (error) {
      if (error instanceof z.ZodError) {
        const newErrors: Record<string, string> = {}
        error.errors.forEach(err => {
          const path = err.path[0]
          if (path) {
            newErrors[path.toString()] = err.message
          }
        })
        setErrors(newErrors)
      } else if (error instanceof Error) {
        setSubmitError(error.message)
      }
    } finally {
      setLoading(false)
    }
  }

  if (!sessionReady) {
    return (
      <div className="w-full max-w-md mx-auto">
        <div className="text-center text-gray-500">Verification...</div>
      </div>
    )
  }

  if (!hasSession) {
    return (
      <div className="w-full max-w-md mx-auto">
        <div className="bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded-lg text-center">
          <h2 className="text-xl font-bold mb-2">Lien expire</h2>
          <p className="mb-4">Ce lien de reinitialisation est expire ou invalide.</p>
          <Link href="/forgot-password" className="text-yellow-700 hover:underline font-bold">
            Demander un nouveau lien
          </Link>
        </div>
      </div>
    )
  }

  if (success) {
    return (
      <div className="w-full max-w-md mx-auto">
        <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded-lg text-center" role="status" aria-live="polite">
          <h2 className="text-xl font-bold mb-2">Mot de passe reinitialise</h2>
          <p className="mb-4">Votre mot de passe a ete change avec succes.</p>
          <p className="text-sm">Redirection vers la connexion...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="bg-white rounded-lg shadow-md p-8">
        <h1 className="text-3xl font-bold text-center mb-2">Reinitialiser le mot de passe</h1>
        <p className="text-center text-gray-600 mb-8">Entrez votre nouveau mot de passe</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Nouveau mot de passe</label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              minLength={6}
              required
              placeholder="******"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
            />
            {errors.password && (
              <p className="text-red-500 text-sm mt-1">{errors.password}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Confirmer le mot de passe</label>
            <input
              type="password"
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              minLength={6}
              required
              placeholder="******"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
            />
            {errors.confirmPassword && (
              <p className="text-red-500 text-sm mt-1">{errors.confirmPassword}</p>
            )}
          </div>

          {submitError && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded" role="alert">
              {submitError}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-2 rounded-lg font-bold hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed mt-6"
          >
            {loading ? 'Reinitialisation...' : 'Reinitialiser le mot de passe'}
          </button>

          <div className="text-center mt-4">
            <Link href="/login" className="text-blue-600 hover:underline text-sm">
              Retour a la connexion
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}
