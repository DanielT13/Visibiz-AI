'use client'

import { useState, FormEvent, ChangeEvent } from 'react'
import { z } from 'zod'

const WaitlistSchema = z.object({
  email: z.string().email('Email invalide'),
  businessName: z.string().min(2, 'Nom requis'),
  whatsappNumber: z.string().regex(/^[0-9\s+-]+$/, 'Numero invalide'),
  businessType: z.string().min(1, 'Selectionnez un type'),
})

type WaitlistFormData = z.infer<typeof WaitlistSchema>

export default function WaitlistForm() {
  const [formData, setFormData] = useState<WaitlistFormData>({
    email: '',
    businessName: '',
    whatsappNumber: '',
    businessType: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [submittedEmail, setSubmittedEmail] = useState('')

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }))

    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: '',
      }))
    }
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    setErrors({})

    try {
      const validated = WaitlistSchema.parse(formData)

      const response = await fetch('/api/waitlist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: validated.email,
          businessName: validated.businessName,
          whatsappNumber: validated.whatsappNumber,
          businessType: validated.businessType,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        setErrors({ submit: result.error || 'Une erreur est survenue' })
        return
      }

      setSubmittedEmail(validated.email)
      setSuccess(true)
      setFormData({
        email: '',
        businessName: '',
        whatsappNumber: '',
        businessType: '',
      })

      setTimeout(() => {
        setSuccess(false)
      }, 5000)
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
      } else {
        setErrors({ submit: 'Erreur lors de l\'inscription' })
      }
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div className="bg-green-500 text-white p-6 rounded-lg text-center" role="status" aria-live="polite">
        <h3 className="text-2xl font-bold mb-2">Bienvenue a bord!</h3>
        <p>Un email de confirmation a ete envoye a <strong>{submittedEmail}</strong></p>
        <p className="mt-2 text-green-100">Nous vous contacterons bientot pour activer votre compte.</p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errors.submit && (
        <div className="bg-red-500 text-white p-4 rounded-lg text-center" role="alert">
          <h3 className="text-xl font-bold mb-1">Erreur</h3>
          <p>{errors.submit}</p>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium mb-2">Email</label>
        <input
          type="email"
          name="email"
          value={formData.email}
          onChange={handleChange}
          required
          placeholder="votre@email.com"
          className="w-full px-4 py-3 rounded-lg bg-blue-500 bg-opacity-30 text-white placeholder-blue-200 border border-blue-400 focus:outline-none focus:border-blue-300"
        />
        {errors.email && (
          <p className="text-red-300 text-sm mt-1">{errors.email}</p>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">Nom de votre entreprise</label>
        <input
          type="text"
          name="businessName"
          value={formData.businessName}
          onChange={handleChange}
          required
          placeholder="ex. Boutique Elegance"
          className="w-full px-4 py-3 rounded-lg bg-blue-500 bg-opacity-30 text-white placeholder-blue-200 border border-blue-400 focus:outline-none focus:border-blue-300"
        />
        {errors.businessName && (
          <p className="text-red-300 text-sm mt-1">{errors.businessName}</p>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">Numero WhatsApp</label>
        <input
          type="tel"
          name="whatsappNumber"
          value={formData.whatsappNumber}
          onChange={handleChange}
          required
          placeholder="ex. +228 90 123 456"
          className="w-full px-4 py-3 rounded-lg bg-blue-500 bg-opacity-30 text-white placeholder-blue-200 border border-blue-400 focus:outline-none focus:border-blue-300"
        />
        {errors.whatsappNumber && (
          <p className="text-red-300 text-sm mt-1">{errors.whatsappNumber}</p>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">Type de commerce</label>
        <select
          name="businessType"
          value={formData.businessType}
          onChange={handleChange}
          required
          className="w-full px-4 py-3 rounded-lg bg-blue-500 bg-opacity-30 text-white border border-blue-400 focus:outline-none focus:border-blue-300"
        >
          <option value="">-- Selectionnez --</option>
          <option value="fashion">Mode & Accessoires</option>
          <option value="beauty">Beaute & Cosmetiques</option>
          <option value="food">Restauration & Alimentation</option>
          <option value="electronics">Electronique</option>
          <option value="services">Services (Coaching, etc)</option>
          <option value="other">Autre</option>
        </select>
        {errors.businessType && (
          <p className="text-red-300 text-sm mt-1">{errors.businessType}</p>
        )}
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-white text-blue-600 py-3 rounded-lg font-bold hover:bg-blue-50 transition disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? 'Inscription en cours...' : 'Rejoindre la Waitlist'}
      </button>

      <p className="text-center text-blue-100 text-sm">
        Acces gratuit 3 mois - Support prioritaire - Votre avis sur le produit
      </p>
    </form>
  )
}
