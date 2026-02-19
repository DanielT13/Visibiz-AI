'use client'

import { useState, FormEvent, ChangeEvent, useEffect } from 'react'
import { z } from 'zod'

const CreateBusinessSchema = z.object({
  name: z.string().min(2, 'Au minimum 2 caracteres').max(50, 'Maximum 50 caracteres'),
})

export type CreateBusinessFormData = z.infer<typeof CreateBusinessSchema>

interface CreateBusinessModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (data: CreateBusinessFormData) => Promise<void>
  loading?: boolean
}

export default function CreateBusinessModal({
  isOpen,
  onClose,
  onSubmit,
  loading = false,
}: CreateBusinessModalProps) {
  const [formData, setFormData] = useState<CreateBusinessFormData>({
    name: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState('')

  useEffect(() => {
    if (!isOpen) {
      setErrors({})
      setSubmitError('')
    }
  }, [isOpen])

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
    setErrors({})
    setSubmitError('')

    try {
      const validated = CreateBusinessSchema.parse(formData)
      await onSubmit(validated)
      setFormData({ name: '' })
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
          <h2 className="text-2xl font-bold text-gray-900">Creer une entreprise</h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">Nom de l&apos;entreprise</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="Ma Boutique"
              className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-blue-500 focus:outline-none"
              autoFocus
              required
            />
            {errors.name && (
              <p className="mt-1 text-sm text-red-500">{errors.name}</p>
            )}
          </div>

          {submitError && (
            <div className="rounded border border-red-400 bg-red-100 px-4 py-3 text-red-700">
              {submitError}
            </div>
          )}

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
              {loading ? 'Creation...' : 'Creer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
