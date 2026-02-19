'use client'

import { useState, FormEvent, ChangeEvent, useEffect } from 'react'
import { z } from 'zod'
import { PLATFORM_LABELS } from '@/types/business'

const ConnectAccountSchema = z.object({
  platform: z.enum(['whatsapp', 'facebook', 'tiktok']),
  account_name: z.string().min(2, 'Le nom doit contenir au moins 2 caractÃ¨res').max(50, 'Maximum 50 caractÃ¨res'),
  account_id: z.string().min(1, 'L\'ID du compte est requis'),
  whatsapp_phone_number_id: z.string().max(100, 'Maximum 100 caracteres').optional(),
})

type ConnectAccountFormData = z.infer<typeof ConnectAccountSchema>

interface ConnectSocialAccountModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (data: ConnectAccountFormData) => Promise<void>
  loading?: boolean
}

export default function ConnectSocialAccountModal({
  isOpen,
  onClose,
  onSubmit,
  loading = false,
}: ConnectSocialAccountModalProps) {
  const [formData, setFormData] = useState<ConnectAccountFormData>({
    platform: 'whatsapp',
    account_name: '',
    account_id: '',
    whatsapp_phone_number_id: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState('')

  useEffect(() => {
    if (!isOpen) {
      setErrors({})
      setSubmitError('')
    }
  }, [isOpen])

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData(prev => {
      const next = { ...prev, [name]: value } as ConnectAccountFormData
      if (name === 'platform' && value !== 'whatsapp') {
        next.whatsapp_phone_number_id = ''
      }
      return next
    })
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }))
    }
    if (submitError) {
      setSubmitError('')
    }
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setErrors({})
    setSubmitError('')

    try {
      const validated = ConnectAccountSchema.parse({
        ...formData,
        account_name: formData.account_name.trim(),
        account_id: formData.account_id.trim(),
        whatsapp_phone_number_id: formData.whatsapp_phone_number_id?.trim() || undefined,
      })
      await onSubmit(validated)
      setFormData({ platform: 'whatsapp', account_name: '', account_id: '', whatsapp_phone_number_id: '' })
      onClose()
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
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
      <div className="w-full max-w-md rounded-lg bg-white shadow-lg">
        <div className="border-b border-gray-200 p-6">
          <h2 className="text-2xl font-bold text-gray-900">Connecter un compte</h2>
          <p className="text-sm text-gray-600 mt-1">Connectez votre compte social pour commencer Ã  recevoir des messages</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {/* Platform */}
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">Plateforme</label>
            <select
              name="platform"
              value={formData.platform}
              onChange={handleChange}
              className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              {Object.entries(PLATFORM_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          {/* Account Name */}
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">Nom du compte</label>
            <input
              type="text"
              name="account_name"
              value={formData.account_name}
              onChange={handleChange}
              placeholder="Ma Boutique Togo"
              className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              autoFocus
            />
            {errors.account_name && (
              <p className="mt-1 text-sm text-red-500">{errors.account_name}</p>
            )}
          </div>

          {/* Account ID */}
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">ID du compte</label>
            <input
              type="text"
              name="account_id"
              value={formData.account_id}
              onChange={handleChange}
              placeholder="123456789"
              className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <p className="mt-1 text-xs text-gray-500">
              {formData.platform === 'whatsapp' 
                ? 'NumÃ©ro de tÃ©lÃ©phone WhatsApp Business (ex: 22890123456)'
                : 'ID de la page ou du compte'}
            </p>
            {errors.account_id && (
              <p className="mt-1 text-sm text-red-500">{errors.account_id}</p>
            )}
          </div>

          {formData.platform === 'whatsapp' && (
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">Phone Number ID (Meta)</label>
              <input
                type="text"
                name="whatsapp_phone_number_id"
                value={formData.whatsapp_phone_number_id || ''}
                onChange={handleChange}
                placeholder="123456789012345"
                className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <p className="mt-1 text-xs text-gray-500">
                Optionnel mais recommandÃ© pour un routage webhook fiable si vous avez plusieurs numÃ©ros WhatsApp.
              </p>
              {errors.whatsapp_phone_number_id && (
                <p className="mt-1 text-sm text-red-500">{errors.whatsapp_phone_number_id}</p>
              )}
            </div>
          )}

          {/* Info Box */}
          <div className="rounded-lg bg-blue-50 border border-blue-200 p-4">
            <p className="text-sm text-blue-800">
              <strong>Note:</strong> Pour une intÃ©gration complÃ¨te, vous devrez configurer les clÃ©s API dans les paramÃ¨tres.
              Cette Ã©tape enregistre le compte pour le suivi.
            </p>
          </div>

          {/* Submit Error */}
          {submitError && (
            <div className="rounded border border-red-400 bg-red-100 px-4 py-3 text-red-700">
              {submitError}
            </div>
          )}

          {/* Actions */}
          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex-1 rounded-lg border border-gray-300 px-4 py-2 font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-lg bg-blue-600 px-4 py-2 font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Connexion...' : 'Connecter'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
