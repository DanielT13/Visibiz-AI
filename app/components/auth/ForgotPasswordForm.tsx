'use client'

import { useState, FormEvent, ChangeEvent } from 'react'
import Link from 'next/link'
import { z } from 'zod'
import { useAuth } from '@/lib/auth-context'

const ForgotPasswordSchema = z.object({
  email: z.string().email('Email invalide'),
})

type ForgotPasswordFormData = z.infer<typeof ForgotPasswordSchema>

export default function ForgotPasswordForm() {
  const { resetPassword } = useAuth()

  const [formData, setFormData] = useState<ForgotPasswordFormData>({
    email: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [success, setSuccess] = useState(false)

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
      const validated = ForgotPasswordSchema.parse(formData)
      await resetPassword(validated.email)
      setSuccess(true)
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

  if (success) {
    return (
      <div className="w-full max-w-md mx-auto">
        <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded-lg text-center">
          <h2 className="text-xl font-bold mb-2">Verifiez votre email!</h2>
          <p className="mb-4">Un lien de reinitialisation a ete envoye a <strong>{formData.email}</strong></p>
          <p className="text-sm mb-4">Suivez les instructions dans l&apos;email pour reinitialiser votre mot de passe.</p>
          <Link href="/login" className="text-green-700 hover:underline font-bold">
            Retour a la connexion
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="bg-white rounded-lg shadow-md p-8">
        <h1 className="text-3xl font-bold text-center mb-2">Mot de passe oublie</h1>
        <p className="text-center text-gray-600 mb-8">Entrez votre email pour reinitialiser votre mot de passe</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Email */}
          <div>
            <label className="block text-sm font-medium mb-2">Email</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="votre@email.com"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
            />
            {errors.email && (
              <p className="text-red-500 text-sm mt-1">{errors.email}</p>
            )}
          </div>

          {/* Submit Error */}
          {submitError && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
              {submitError}
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-2 rounded-lg font-bold hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed mt-6"
          >
            {loading ? 'Envoi...' : 'Envoyer le lien de reinitialisation'}
          </button>

          {/* Links */}
          <div className="flex items-center gap-1 mt-4 text-sm text-gray-600">
            <span>Vous vous souvenez de votre mot de passe?</span>
            <Link href="/login" className="text-blue-600 hover:underline font-medium">
              Se connecter
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}

