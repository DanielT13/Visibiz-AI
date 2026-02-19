'use client'

import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '@/lib/auth-context'
import { createClient } from '@/lib/supabase'
import ConnectSocialAccountModal from '@/components/business/ConnectSocialAccountModal'
import { SocialAccount, BusinessStats, PLATFORM_ICONS, PLATFORM_COLORS, PLATFORM_LABELS } from '@/types/business'
import { triggerOnboardingRefresh } from '@/lib/onboarding-client'

interface BusinessDetails {
  id: string
  name: string
  plan: string
  status: string
  description?: string | null
  phone?: string | null
  city?: string | null
  created_at?: string | null
}

interface BusinessFormData {
  name: string
  description: string
  phone: string
  city: string
}

type ConnectAccountPayload = {
  platform: string
  account_name: string
  account_id: string
  whatsapp_phone_number_id?: string
}

function toFriendlyError(message: string) {
  if (message.toLowerCase().includes('duplicate key')) {
    return 'Une entreprise avec ce nom existe déjà.'
  }
  return 'Opération impossible pour le moment. Réessayez.'
}

function getWhatsappPhoneNumberId(metadata: Record<string, unknown> | null | undefined): string | null {
  if (!metadata) return null
  const value = metadata.phone_number_id
  if (typeof value !== 'string') return null
  const normalized = value.trim()
  return normalized.length > 0 ? normalized : null
}

export default function BusinessDetailsPage() {
  const { user } = useAuth()
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const businessId = typeof params?.id === 'string' ? params.id : ''

  const [business, setBusiness] = useState<BusinessDetails | null>(null)
  const [formData, setFormData] = useState<BusinessFormData>({
    name: '',
    description: '',
    phone: '',
    city: '',
  })
  const [stats, setStats] = useState<BusinessStats>({
    contactsCount: 0,
    messagesCount: 0,
    newContactsThisWeek: 0,
    messagesThisWeek: 0,
  })
  const [socialAccounts, setSocialAccounts] = useState<SocialAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false)
  const [connectingAccount, setConnectingAccount] = useState(false)
  const [deleteAccountConfirm, setDeleteAccountConfirm] = useState<string | null>(null)

  const fetchBusiness = useCallback(async () => {
    if (!user || !businessId) {
      setLoading(false)
      return
    }

    try {
      setError('')
      const supabase = createClient()
      
      // Fetch business details
      const { data: businessData, error: queryError } = await supabase
        .from('businesses')
        .select('id, name, plan, status, description, phone, city, created_at')
        .eq('id', businessId)
        .single()

      if (queryError) {
        throw queryError
      }

      setBusiness(businessData)
      setFormData({
        name: businessData.name || '',
        description: businessData.description || '',
        phone: businessData.phone || '',
        city: businessData.city || '',
      })

      // Fetch stats
      const [contactsResult, messagesResult, weekContactsResult, weekMessagesResult] = await Promise.all([
        supabase.from('contacts').select('id', { count: 'exact', head: true }).eq('business_id', businessId),
        supabase.from('messages').select('id', { count: 'exact', head: true }).eq('business_id', businessId),
        supabase.from('contacts').select('id', { count: 'exact', head: true }).eq('business_id', businessId).gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()),
        supabase.from('messages').select('id', { count: 'exact', head: true }).eq('business_id', businessId).gte('sent_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()),
      ])

      setStats({
        contactsCount: contactsResult.count || 0,
        messagesCount: messagesResult.count || 0,
        newContactsThisWeek: weekContactsResult.count || 0,
        messagesThisWeek: weekMessagesResult.count || 0,
      })

      // Fetch social accounts
      const { data: accountsData } = await supabase
        .from('social_accounts')
        .select('*')
        .eq('business_id', businessId)

      setSocialAccounts(accountsData || [])
    } catch (err) {
      console.error('Error fetching business details:', err)
      setError('Impossible de charger cette entreprise.')
    } finally {
      setLoading(false)
    }
  }, [user, businessId])

  useEffect(() => {
    fetchBusiness()
  }, [fetchBusiness])

  const handleChange = (field: keyof BusinessFormData, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }))
    if (actionError) {
      setActionError('')
    }
    if (successMessage) {
      setSuccessMessage('')
    }
  }

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!user || !business) {
      setActionError('Session invalide.')
      return
    }

    const trimmedName = formData.name.trim()
    if (trimmedName.length < 2 || trimmedName.length > 50) {
      setActionError('Le nom doit contenir entre 2 et 50 caractères.')
      return
    }

    setSaving(true)
    setActionError('')
    setSuccessMessage('')

    try {
      const supabase = createClient()
      const { data, error: updateError } = await supabase
        .from('businesses')
        .update({
          name: trimmedName,
          description: formData.description.trim() || null,
          phone: formData.phone.trim() || null,
          city: formData.city.trim() || null,
        })
        .eq('id', business.id)
        .eq('owner_id', user.id)
        .select('id, name, plan, status, description, phone, city, created_at')
        .single()

      if (updateError) {
        throw updateError
      }

      setBusiness(data)
      setFormData({
        name: data.name || '',
        description: data.description || '',
        phone: data.phone || '',
        city: data.city || '',
      })
      setSuccessMessage('Entreprise mise à jour.')
    } catch (err) {
      console.error('Error updating business:', err)
      const message = err instanceof Error ? toFriendlyError(err.message) : 'Échec de mise à jour.'
      setActionError(message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!user || !business) {
      setActionError('Session invalide.')
      return
    }

    const confirmed = window.confirm('Confirmer la suppression de cette entreprise ? Cette action est irréversible.')
    if (!confirmed) {
      return
    }

    setDeleting(true)
    setActionError('')
    setSuccessMessage('')

    try {
      const supabase = createClient()
      const { error: deleteError } = await supabase
        .from('businesses')
        .delete()
        .eq('id', business.id)
        .eq('owner_id', user.id)

      if (deleteError) {
        throw deleteError
      }

      router.push('/dashboard')
    } catch (err) {
      console.error('Error deleting business:', err)
      const message = err instanceof Error ? toFriendlyError(err.message) : 'Échec de suppression.'
      setActionError(message)
      setDeleting(false)
    }
  }

  const handleConnectAccount = async (data: ConnectAccountPayload) => {
    if (!business) return

    setConnectingAccount(true)
    const supabase = createClient()

    try {
      const accountName = data.account_name.trim()
      const accountId = data.account_id.trim()
      const phoneNumberId = data.whatsapp_phone_number_id?.trim()

      const metadata: Record<string, unknown> = {}
      if (data.platform === 'whatsapp') {
        metadata.display_phone_number = accountId
        if (phoneNumberId) {
          metadata.phone_number_id = phoneNumberId
        }
      }

      const { error } = await supabase
        .from('social_accounts')
        .insert({
          business_id: business.id,
          platform: data.platform,
          account_name: accountName || null,
          account_id: accountId,
          is_active: true,
          ...(Object.keys(metadata).length > 0 ? { metadata } : {}),
        })

      if (error) throw error

      // Refresh social accounts
      const { data: accountsData } = await supabase
        .from('social_accounts')
        .select('*')
        .eq('business_id', business.id)

      setSocialAccounts(accountsData || [])
      triggerOnboardingRefresh()
    } finally {
      setConnectingAccount(false)
    }
  }

  const handleDisconnectAccount = async (accountId: string) => {
    if (!business) return

    const supabase = createClient()
    const { error } = await supabase
      .from('social_accounts')
      .delete()
      .eq('id', accountId)

    if (error) {
      console.error('Error disconnecting account:', error)
      return
    }

    setSocialAccounts(prev => prev.filter(a => a.id !== accountId))
    setDeleteAccountConfirm(null)
    triggerOnboardingRefresh()
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="inline-block h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-500">Chargement de l&apos;entreprise...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-4 rounded-xl border border-red-200 bg-red-50 p-6">
        <p className="text-red-700">{error}</p>
        <Link href="/dashboard" className="inline-block font-semibold text-blue-600 hover:underline">
          Retour au tableau de bord
        </Link>
      </div>
    )
  }

  if (!business) {
    return (
      <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-6">
        <p className="text-gray-700">Entreprise introuvable.</p>
        <Link href="/dashboard" className="inline-block font-semibold text-blue-600 hover:underline">
          Retour au tableau de bord
        </Link>
      </div>
    )
  }

  const createdAt = business.created_at
    ? new Date(business.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    : '-'

  return (
    <div className="space-y-6 animate-fadeInUp">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{business.name}</h1>
          <p className="text-gray-600 mt-1">Créée le {createdAt}</p>
        </div>
        <Link href="/dashboard" className="font-semibold text-blue-600 hover:underline">
          Retour au tableau de bord
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <p className="text-sm text-gray-600">Contacts</p>
          <p className="text-3xl font-bold text-blue-600">{stats.contactsCount}</p>
          <p className="text-xs text-green-600 mt-1">+{stats.newContactsThisWeek} cette semaine</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <p className="text-sm text-gray-600">Messages</p>
          <p className="text-3xl font-bold text-green-600">{stats.messagesCount}</p>
          <p className="text-xs text-green-600 mt-1">+{stats.messagesThisWeek} cette semaine</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <p className="text-sm text-gray-600">Plan</p>
          <p className="text-3xl font-bold text-purple-600 capitalize">{business.plan}</p>
          <p className="text-xs text-gray-500 mt-1">Abonnement actuel</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <p className="text-sm text-gray-600">Statut</p>
          <p className="text-3xl font-bold text-gray-900 capitalize">{business.status}</p>
          <p className="text-xs text-gray-500 mt-1">État du compte</p>
        </div>
      </div>

      {/* Social Accounts */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between border-b border-gray-100 p-5">
          <h2 className="text-xl font-semibold text-gray-900">Comptes connectés</h2>
          <button
            onClick={() => setIsConnectModalOpen(true)}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition"
          >
            + Connecter
          </button>
        </div>

        {socialAccounts.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-gray-500 mb-4">Aucun compte social connecté</p>
            <button
              onClick={() => setIsConnectModalOpen(true)}
              className="inline-block rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-3 font-semibold text-white hover:shadow-lg transition"
            >
              Connecter votre premier compte
            </button>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {socialAccounts.map((account) => (
              <div key={account.id} className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <span className={`text-2xl p-2 rounded-lg ${PLATFORM_COLORS[account.platform] || 'bg-gray-100'}`}>
                    {PLATFORM_ICONS[account.platform] || ' '}
                  </span>
                  <div>
                    <p className="font-semibold text-gray-900">{account.account_name || 'Sans nom'}</p>
                    <p className="text-sm text-gray-600">
                      {PLATFORM_LABELS[account.platform]} · {account.account_id}
                    </p>
                    {account.platform === 'whatsapp' && getWhatsappPhoneNumberId(account.metadata) && (
                      <p className="text-xs text-gray-500">
                        Phone Number ID: {getWhatsappPhoneNumberId(account.metadata)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`px-2 py-1 rounded text-xs font-medium ${account.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>
                    {account.is_active ? 'Actif' : 'Inactif'}
                  </span>
                  {deleteAccountConfirm === account.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleDisconnectAccount(account.id)}
                        className="px-2 py-1 text-xs bg-red-600 text-white rounded hover:bg-red-700"
                      >
                        Confirmer
                      </button>
                      <button
                        onClick={() => setDeleteAccountConfirm(null)}
                        className="px-2 py-1 text-xs bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
                      >
                        Annuler
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setDeleteAccountConfirm(account.id)}
                      className="text-gray-400 hover:text-red-600 transition"
                      title="Déconnecter"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          href={`/dashboard/contacts?business=${business.id}`}
          className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition group"
        >
          <div className="flex items-center gap-4">
            <span className="text-3xl"> contacts</span>
            <div>
              <p className="font-semibold text-gray-900 group-hover:text-blue-600 transition">Gérer les contacts</p>
              <p className="text-sm text-gray-600">{stats.contactsCount} contacts</p>
            </div>
          </div>
        </Link>
        <Link
          href="/dashboard/messages"
          className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition group"
        >
          <div className="flex items-center gap-4">
            <span className="text-3xl"> messages</span>
            <div>
              <p className="font-semibold text-gray-900 group-hover:text-blue-600 transition">Voir les messages</p>
              <p className="text-sm text-gray-600">{stats.messagesCount} messages</p>
            </div>
          </div>
        </Link>
        <Link
          href="/dashboard/analytics"
          className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition group"
        >
          <div className="flex items-center gap-4">
            <span className="text-3xl"> analytics</span>
            <div>
              <p className="font-semibold text-gray-900 group-hover:text-blue-600 transition">Analytics</p>
              <p className="text-sm text-gray-600">Statistiques détaillées</p>
            </div>
          </div>
        </Link>
      </div>

      {/* Settings Form */}
      <form onSubmit={handleSave} className="space-y-4 rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-semibold text-gray-900">Paramètres de l&apos;entreprise</h2>

        {actionError && (
          <div className="rounded border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
            {actionError}
          </div>
        )}

        {successMessage && (
          <div className="rounded border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-700">
            {successMessage}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">Nom *</label>
            <input
              type="text"
              value={formData.name}
              onChange={event => handleChange('name', event.target.value)}
              className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              required
              minLength={2}
              maxLength={50}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">Téléphone</label>
            <input
              type="tel"
              value={formData.phone}
              onChange={event => handleChange('phone', event.target.value)}
              placeholder="+228 90 00 00 00"
              className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">Ville</label>
            <input
              type="text"
              value={formData.city}
              onChange={event => handleChange('city', event.target.value)}
              placeholder="Lomé"
              className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-2 block text-sm font-medium text-gray-700">Description</label>
            <textarea
              value={formData.description}
              onChange={event => handleChange('description', event.target.value)}
              rows={3}
              className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              placeholder="Décrivez votre entreprise..."
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-4 border-t border-gray-100">
          <button
            type="submit"
            disabled={saving || deleting}
            className="rounded-lg bg-blue-600 px-6 py-2 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? 'Enregistrement...' : 'Enregistrer'}
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={saving || deleting}
            className="rounded-lg bg-red-600 px-6 py-2 font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {deleting ? 'Suppression...' : 'Supprimer l\'entreprise'}
          </button>
        </div>
      </form>

      {/* Connect Modal */}
      <ConnectSocialAccountModal
        isOpen={isConnectModalOpen}
        onClose={() => setIsConnectModalOpen(false)}
        onSubmit={handleConnectAccount}
        loading={connectingAccount}
      />
    </div>
  )
}


