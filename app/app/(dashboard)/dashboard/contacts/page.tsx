'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { createClient } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import ContactModal from '@/components/contacts/ContactModal'
import { Contact, ContactFormData, SEGMENT_LABELS, SEGMENT_COLORS, PLATFORM_LABELS } from '@/types/contacts'
import { triggerOnboardingRefresh } from '@/lib/onboarding-client'
import Skeleton, { SkeletonStatsCard, SkeletonListItem } from '@/components/ui/Skeleton'
import EmptyState, { EmptyContacts, EmptySearchResults } from '@/components/ui/EmptyState'
import Pagination from '@/components/ui/Pagination'

const ITEMS_PER_PAGE = 20

const AUTO_APPLY_AI_SEGMENT_STORAGE_KEY = 'visibiz.contacts.autoApplyAiSegment'

type AiScoreState = {
  loading: boolean
  score?: 'new' | 'warm' | 'hot' | 'inactive'
  confidence?: number
  reason?: string
  fallbackUsed?: boolean
  autoApplied?: boolean
  retryAfterSeconds?: number
  error?: string
}

type BulkScoreSummary = {
  requested: number
  processed: number
  success: number
  failed: number
  fallback: number
  segmentUpdated: number
}

type BulkScoreItem = {
  contactId: string
  success: boolean
  result?: {
    score: 'new' | 'warm' | 'hot' | 'inactive'
    confidence: number
    reason: string
  }
  fallbackUsed?: boolean
  segmentBefore?: 'new' | 'warm' | 'hot' | 'inactive'
  segmentAfter?: 'new' | 'warm' | 'hot' | 'inactive'
  segmentApplied?: boolean
  retryAfterSeconds?: number
  error?: string
}

type BulkContactScoreResponse = {
  summary?: BulkScoreSummary
  items?: BulkScoreItem[]
  error?: string
}

type SingleScoreResponse = {
  result?: {
    score: 'new' | 'warm' | 'hot' | 'inactive'
    confidence: number
    reason: string
  }
  fallbackUsed?: boolean
  retryAfterSeconds?: number
  error?: string
}

type ContactScoreMessageRow = {
  direction?: unknown
  content?: unknown
  sent_at?: unknown
}

type ContactScoreMessage = {
  direction: string
  content: string
  sent_at: string
}

function getContactAgeInDays(firstContactAt?: string | null): number {
  if (!firstContactAt) return 0

  const firstContactDate = new Date(firstContactAt)
  if (!Number.isFinite(firstContactDate.getTime())) return 0

  const diffMs = Date.now() - firstContactDate.getTime()
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)))
}

export default function ContactsPage() {
  const { user } = useAuth()
  const [contacts, setContacts] = useState<Contact[]>([])
  const [businessId, setBusinessId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [segmentFilter, setSegmentFilter] = useState<string>('all')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create')
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)
  const [aiScores, setAiScores] = useState<Record<string, AiScoreState>>({})
  const [autoApplyAiSegment, setAutoApplyAiSegment] = useState(false)
  const [bulkScoring, setBulkScoring] = useState(false)
  const [bulkScoreSummary, setBulkScoreSummary] = useState<BulkScoreSummary | null>(null)
  const [bulkScoreError, setBulkScoreError] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, segmentFilter])

  useEffect(() => {
    try {
      const rawValue = window.localStorage.getItem(AUTO_APPLY_AI_SEGMENT_STORAGE_KEY)
      if (rawValue === null) return
      setAutoApplyAiSegment(rawValue === 'true')
    } catch (error) {
      console.error('Error reading AI segment preference:', error)
    }
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem(
        AUTO_APPLY_AI_SEGMENT_STORAGE_KEY,
        autoApplyAiSegment ? 'true' : 'false'
      )
    } catch (error) {
      console.error('Error saving AI segment preference:', error)
    }
  }, [autoApplyAiSegment])

  // Fetch user's business
  const fetchBusiness = useCallback(async () => {
    if (!user) return null

    const supabase = createClient()
    const { data, error } = await supabase
      .from('businesses')
      .select('id')
      .eq('owner_id', user.id)
      .limit(1)
      .single()

    if (error) {
      console.error('Error fetching business:', error)
      return null
    }

    return data?.id || null
  }, [user])

  // Fetch contacts
  const fetchContacts = useCallback(async (bizId: string) => {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('contacts')
      .select('*')
      .eq('business_id', bizId)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching contacts:', error)
      return []
    }

    return data || []
  }, [])

  // Initial load
  useEffect(() => {
    async function loadData() {
      setLoading(true)
      const bizId = await fetchBusiness()
      setBusinessId(bizId)
      
      if (bizId) {
        const contactsData = await fetchContacts(bizId)
        setContacts(contactsData)
        setAiScores({})
        setBulkScoreSummary(null)
        setBulkScoreError(null)
      }
      
      setLoading(false)
    }

    if (user) {
      loadData()
    }
  }, [user, fetchBusiness, fetchContacts])

  // Filter contacts
  const filteredContacts = useMemo(() => {
    return contacts.filter(contact => {
      const matchesSearch = searchQuery === '' || 
        contact.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        contact.phone?.includes(searchQuery) ||
        contact.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        contact.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()))

      const matchesSegment = segmentFilter === 'all' || contact.segment === segmentFilter

      return matchesSearch && matchesSegment
    })
  }, [contacts, searchQuery, segmentFilter])

  // Paginated contacts
  const paginatedContacts = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE
    const end = start + ITEMS_PER_PAGE
    return filteredContacts.slice(start, end)
  }, [filteredContacts, currentPage])

  // Total pages
  const totalPages = useMemo(() => {
    return Math.ceil(filteredContacts.length / ITEMS_PER_PAGE)
  }, [filteredContacts.length])

  // Stats
  const stats = useMemo(() => {
    return {
      total: contacts.length,
      new: contacts.filter(c => c.segment === 'new').length,
      warm: contacts.filter(c => c.segment === 'warm').length,
      hot: contacts.filter(c => c.segment === 'hot').length,
      inactive: contacts.filter(c => c.segment === 'inactive').length,
    }
  }, [contacts])

  // Open create modal
  const handleCreate = () => {
    setSelectedContact(null)
    setModalMode('create')
    setIsModalOpen(true)
  }

  // Open edit modal
  const handleEdit = (contact: Contact) => {
    setSelectedContact(contact)
    setModalMode('edit')
    setIsModalOpen(true)
  }

  // Score contact with AI
  const handleScoreContact = async (contact: Contact) => {
    if (!businessId) return

    setAiScores(prev => ({
      ...prev,
      [contact.id]: {
        ...prev[contact.id],
        loading: true,
        autoApplied: undefined,
        fallbackUsed: undefined,
        retryAfterSeconds: undefined,
        error: undefined,
      },
    }))

    const supabase = createClient()

    try {
      const { data: messageData, error: messageError } = await supabase
        .from('messages')
        .select('direction, content, sent_at')
        .eq('business_id', businessId)
        .eq('contact_id', contact.id)
        .order('sent_at', { ascending: false })
        .limit(20)

      if (messageError) {
        throw messageError
      }

      const normalizedMessages = ((messageData || []) as ContactScoreMessageRow[])
        .filter((message): message is ContactScoreMessage => (
          typeof message.direction === 'string' &&
          typeof message.content === 'string' &&
          message.content.trim().length > 0 &&
          typeof message.sent_at === 'string'
        ))
        .map(message => ({
          direction: message.direction,
          content: message.content.trim(),
          sent_at: message.sent_at,
        }))

      const response = await fetch('/api/ai/score-contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: normalizedMessages,
          contactAge: getContactAgeInDays(contact.first_contact_at || contact.created_at),
        }),
      })

      const data = await response.json() as SingleScoreResponse

      if (!response.ok || !data.result) {
        setAiScores(prev => ({
          ...prev,
          [contact.id]: {
            ...prev[contact.id],
            loading: false,
            error: data.error || 'Impossible de calculer le score IA',
            retryAfterSeconds: typeof data.retryAfterSeconds === 'number' ? data.retryAfterSeconds : undefined,
          },
        }))
        return
      }

      const aiResult = data.result
      let autoApplied = false
      let autoApplyError: string | undefined

      if (
        autoApplyAiSegment &&
        !data.fallbackUsed &&
        typeof aiResult.score === 'string' &&
        aiResult.score !== contact.segment
      ) {
        const nextSegment = aiResult.score as Contact['segment']
        const updatedAt = new Date().toISOString()

        const { error: segmentUpdateError } = await supabase
          .from('contacts')
          .update({
            segment: nextSegment,
            updated_at: updatedAt,
          })
          .eq('id', contact.id)
          .eq('business_id', businessId)

        if (segmentUpdateError) {
          console.error('Error auto-applying AI segment:', segmentUpdateError)
          autoApplyError = 'Score IA obtenu, mais la mise a jour du segment a echoue'
        } else {
          autoApplied = true
          setContacts(prev => prev.map(item => (
            item.id === contact.id
              ? { ...item, segment: nextSegment, updated_at: updatedAt }
              : item
          )))
          setSelectedContact(prev => (
            prev && prev.id === contact.id
              ? { ...prev, segment: nextSegment, updated_at: updatedAt }
              : prev
          ))
        }
      }

      setAiScores(prev => ({
        ...prev,
        [contact.id]: {
          loading: false,
          score: aiResult.score,
          confidence: aiResult.confidence,
          reason: aiResult.reason,
          fallbackUsed: !!data.fallbackUsed,
          autoApplied,
          retryAfterSeconds: typeof data.retryAfterSeconds === 'number' ? data.retryAfterSeconds : undefined,
          error: autoApplyError,
        },
      }))
    } catch (error) {
      console.error('AI score error:', error)
      setAiScores(prev => ({
        ...prev,
        [contact.id]: {
          ...prev[contact.id],
          loading: false,
          error: 'Erreur lors du calcul IA',
        },
      }))
    }
  }

  // Score all currently filtered contacts (max 50 per run)
  const handleScoreFilteredContacts = async () => {
    if (!businessId) return

    const targetContacts = filteredContacts.slice(0, 50)
    if (targetContacts.length === 0) return

    setBulkScoring(true)
    setBulkScoreSummary(null)
    setBulkScoreError(null)

    setAiScores(prev => {
      const next = { ...prev }
      targetContacts.forEach(contact => {
        next[contact.id] = {
          ...next[contact.id],
          loading: true,
          autoApplied: undefined,
          fallbackUsed: undefined,
          retryAfterSeconds: undefined,
          error: undefined,
        }
      })
      return next
    })

    try {
      const response = await fetch('/api/ai/score-contacts-bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId,
          contactIds: targetContacts.map(contact => contact.id),
          autoApplySegment: autoApplyAiSegment,
        }),
      })

      const data = await response.json() as BulkContactScoreResponse

      if (!response.ok) {
        setBulkScoreError(data.error || 'Impossible de lancer le scoring IA en masse')
        return
      }

      if (data.summary) {
        setBulkScoreSummary(data.summary)
      }

      if (!Array.isArray(data.items)) return
      const bulkItems = data.items

      const itemMap = new Map<string, BulkScoreItem>(bulkItems.map((item) => [item.contactId, item]))

      setAiScores(prev => {
        const next = { ...prev }

        bulkItems.forEach((item) => {
          if (!item || typeof item.contactId !== 'string') return

          if (item.success && item.result) {
            next[item.contactId] = {
              loading: false,
              score: item.result.score,
              confidence: item.result.confidence,
              reason: item.result.reason,
              fallbackUsed: !!item.fallbackUsed,
              autoApplied: !!item.segmentApplied,
              retryAfterSeconds: typeof item.retryAfterSeconds === 'number' ? item.retryAfterSeconds : undefined,
              error: typeof item.error === 'string' ? item.error : undefined,
            }
            return
          }

          next[item.contactId] = {
            ...next[item.contactId],
            loading: false,
            error: typeof item.error === 'string' ? item.error : 'Echec du scoring IA',
            retryAfterSeconds: typeof item.retryAfterSeconds === 'number' ? item.retryAfterSeconds : undefined,
          }
        })

        return next
      })

      setContacts(prev => prev.map(contact => {
        const item = itemMap.get(contact.id)
        if (!item?.segmentApplied || !item.segmentAfter) return contact
        return {
          ...contact,
          segment: item.segmentAfter,
          updated_at: new Date().toISOString(),
        }
      }))

      setSelectedContact(prev => {
        if (!prev) return prev
        const item = itemMap.get(prev.id)
        if (!item?.segmentApplied || !item.segmentAfter) return prev
        return {
          ...prev,
          segment: item.segmentAfter,
          updated_at: new Date().toISOString(),
        }
      })
    } catch (error) {
      console.error('AI bulk score error:', error)
      setBulkScoreError('Erreur lors du scoring IA en masse')
    } finally {
      setBulkScoring(false)
    }
  }

  // Create contact
  const handleCreateSubmit = async (data: ContactFormData) => {
    if (!businessId) {
      throw new Error('Aucune entreprise trouvée. Créez d\'abord une entreprise.')
    }

    setSubmitting(true)
    const supabase = createClient()

    try {
      const { error } = await supabase
        .from('contacts')
        .insert({
          business_id: businessId,
          platform: 'manual',
          name: data.name,
          phone: data.phone || null,
          email: data.email || null,
          notes: data.notes || null,
          tags: data.tags,
          segment: data.segment,
        })

      if (error) throw error

      // Refresh contacts
      const updatedContacts = await fetchContacts(businessId)
      setContacts(updatedContacts)
      setAiScores({})
      setBulkScoreSummary(null)
      setBulkScoreError(null)
      triggerOnboardingRefresh()
    } finally {
      setSubmitting(false)
    }
  }

  // Update contact
  const handleEditSubmit = async (data: ContactFormData) => {
    if (!selectedContact || !businessId) return

    setSubmitting(true)
    const supabase = createClient()

    try {
      const { error } = await supabase
        .from('contacts')
        .update({
          name: data.name,
          phone: data.phone || null,
          email: data.email || null,
          notes: data.notes || null,
          tags: data.tags,
          segment: data.segment,
          updated_at: new Date().toISOString(),
        })
        .eq('id', selectedContact.id)

      if (error) throw error

      // Refresh contacts
      const updatedContacts = await fetchContacts(businessId)
      setContacts(updatedContacts)
      setAiScores({})
      setBulkScoreSummary(null)
      setBulkScoreError(null)
    } finally {
      setSubmitting(false)
    }
  }

  // Delete contact
  const handleDelete = async (contactId: string) => {
    if (!businessId) return

    const supabase = createClient()
    const { error } = await supabase
      .from('contacts')
      .delete()
      .eq('id', contactId)

    if (error) {
      console.error('Error deleting contact:', error)
      return
    }

    setContacts(prev => prev.filter(c => c.id !== contactId))
    setAiScores(prev => {
      const next = { ...prev }
      delete next[contactId]
      return next
    })
    setBulkScoreSummary(null)
    setBulkScoreError(null)
    setDeleteConfirm(null)
    triggerOnboardingRefresh()
  }

  if (loading) {
    return (
      <div className="space-y-6 p-6">
        {/* Header skeleton */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Skeleton className="h-9 w-32 mb-2" />
            <Skeleton className="h-5 w-48" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-10 w-40" />
            <Skeleton className="h-10 w-36" />
          </div>
        </div>

        {/* Stats skeleton */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <SkeletonStatsCard key={i} />
          ))}
        </div>

        {/* Filters skeleton */}
        <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
          <div className="flex flex-col sm:flex-row gap-4">
            <Skeleton className="h-10 flex-1" />
            <Skeleton className="h-10 w-48" />
          </div>
        </div>

        {/* List skeleton */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          {[1, 2, 3, 4, 5].map((i) => (
            <SkeletonListItem key={i} />
          ))}
        </div>
      </div>
    )
  }

  if (!businessId) {
    return (
      <EmptyState
        icon="🏢"
        title="Aucune entreprise"
        description="Créez d'abord une entreprise pour gérer vos contacts."
      />
    )
  }

  return (
    <div className="space-y-6 animate-fadeInUp">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Contacts</h1>
          <p className="text-gray-600 mt-1">Gérez vos prospects et clients</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <button
            onClick={handleScoreFilteredContacts}
            disabled={bulkScoring || filteredContacts.length === 0}
            className="inline-flex items-center justify-center rounded-lg border border-purple-200 bg-purple-50 px-4 py-2.5 text-sm font-semibold text-purple-700 transition hover:bg-purple-100 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {bulkScoring
              ? 'Analyse de la liste...'
              : `Analyser la liste IA (${Math.min(filteredContacts.length, 50)})`}
          </button>
          <button
            onClick={handleCreate}
            className="inline-flex items-center justify-center rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-3 font-semibold text-white transition-all duration-300 hover:scale-105 hover:shadow-lg"
          >
            + Nouveau contact
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
          <p className="text-sm text-gray-600">Total</p>
          <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
          <p className="text-sm text-gray-600">Nouveaux</p>
          <p className="text-2xl font-bold text-blue-600">{stats.new}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
          <p className="text-sm text-gray-600">Tièdes</p>
          <p className="text-2xl font-bold text-yellow-600">{stats.warm}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
          <p className="text-sm text-gray-600">Chauds</p>
          <p className="text-2xl font-bold text-green-600">{stats.hot}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
          <p className="text-sm text-gray-600">Inactifs</p>
          <p className="text-2xl font-bold text-gray-400">{stats.inactive}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <input
              type="text"
              placeholder="Rechercher par nom, téléphone, email ou tag..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <div className="sm:w-48">
            <select
              value={segmentFilter}
              onChange={(e) => setSegmentFilter(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="all">Tous les segments</option>
              {Object.entries(SEGMENT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 rounded-lg bg-purple-50 px-3 py-2">
          <label className="flex items-center gap-2 text-sm text-purple-800">
            <input
              type="checkbox"
              checked={autoApplyAiSegment}
              onChange={(event) => setAutoApplyAiSegment(event.target.checked)}
              className="h-4 w-4 rounded border-purple-300 text-purple-600 focus:ring-purple-500"
            />
            <span>Appliquer automatiquement le segment IA apres une analyse</span>
          </label>
          <p className="mt-1 text-xs text-purple-700">
            Le segment est mis a jour seulement si la reponse IA n utilise pas le mode secours.
          </p>
        </div>

        {bulkScoreError && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {bulkScoreError}
          </div>
        )}

        {bulkScoreSummary && (
          <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-800">
            <p>
              Scoring termine: {bulkScoreSummary.success} succes, {bulkScoreSummary.failed} echecs,
              {` ${bulkScoreSummary.fallback}`} mode secours, {` ${bulkScoreSummary.segmentUpdated}`} segments mis a jour.
            </p>
            <p className="mt-1 text-xs text-blue-700">
              Contacts demandes: {bulkScoreSummary.requested}. Contacts traites: {bulkScoreSummary.processed}.
            </p>
          </div>
        )}
      </div>

      {/* Contacts List */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {filteredContacts.length === 0 ? (
          contacts.length === 0 ? (
            <EmptyContacts onAddContact={handleCreate} />
          ) : (
            <EmptySearchResults searchQuery={searchQuery} />
          )
        ) : (
          <>
            <div className="divide-y divide-gray-100">
              {paginatedContacts.map((contact) => {
              const aiState = aiScores[contact.id]

              return (
              <div
                key={contact.id}
                className="p-4 hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="font-semibold text-gray-900 truncate">
                        {contact.name || 'Sans nom'}
                      </h3>
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${SEGMENT_COLORS[contact.segment]}`}>
                        {SEGMENT_LABELS[contact.segment]}
                      </span>
                      {aiState?.score && (
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${SEGMENT_COLORS[aiState.score]}`}>
                          IA: {SEGMENT_LABELS[aiState.score]}
                          {typeof aiState.confidence === 'number' ? ` ${Math.round(aiState.confidence)}%` : ''}
                        </span>
                      )}
                      {aiState?.fallbackUsed && (
                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                          Mode secours
                        </span>
                      )}
                    </div>
                    
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600">
                      {contact.phone && (
                        <span>ðŸ“ž {contact.phone}</span>
                      )}
                      {contact.email && (
                        <span>âœ‰ï¸ {contact.email}</span>
                      )}
                      <span className="text-gray-400">
                        {PLATFORM_LABELS[contact.platform] || contact.platform}
                      </span>
                    </div>

                    {contact.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {contact.tags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-block px-2 py-0.5 rounded bg-gray-100 text-gray-600 text-xs"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {contact.notes && (
                      <p className="text-sm text-gray-500 mt-2 line-clamp-2">
                        {contact.notes}
                      </p>
                    )}

                    {aiState?.reason && (
                      <p className="text-xs text-blue-700 mt-2 line-clamp-2">
                        IA: {aiState.reason}
                      </p>
                    )}

                    {aiState?.autoApplied && (
                      <p className="text-xs text-green-700 mt-1">
                        Segment mis a jour automatiquement.
                      </p>
                    )}

                    {aiState?.error && (
                      <p className="text-xs text-red-600 mt-2">
                        {aiState.error}
                        {typeof aiState.retryAfterSeconds === 'number'
                          ? ` (${aiState.retryAfterSeconds}s)`
                          : ''}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleScoreContact(contact)}
                      disabled={!!aiState?.loading}
                      className="rounded-lg border border-purple-200 px-3 py-1.5 text-xs font-medium text-purple-700 hover:bg-purple-50 disabled:opacity-60 disabled:cursor-not-allowed transition"
                      title="Analyser ce contact avec l IA"
                    >
                      {aiState?.loading
                        ? 'Analyse...'
                        : aiState?.score
                          ? 'Reanalyser IA'
                          : 'Score IA'}
                    </button>

                    <button
                      onClick={() => handleEdit(contact)}
                      className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                      title="Modifier"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>
                    
                    {deleteConfirm === contact.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleDelete(contact.id)}
                          className="px-2 py-1 text-xs bg-red-600 text-white rounded hover:bg-red-700"
                        >
                          Confirmer
                        </button>
                        <button
                          onClick={() => setDeleteConfirm(null)}
                          className="px-2 py-1 text-xs bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
                        >
                          Annuler
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setDeleteConfirm(contact.id)}
                        className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                        title="Supprimer"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )})}
            </div>

            {/* Pagination */}
            <div className="border-t border-gray-100 p-4">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={filteredContacts.length}
                itemsPerPage={ITEMS_PER_PAGE}
                onPageChange={setCurrentPage}
              />
            </div>
          </>
        )}
      </div>

      {/* Modal */}
      <ContactModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={modalMode === 'create' ? handleCreateSubmit : handleEditSubmit}
        initialData={selectedContact ? {
          name: selectedContact.name || '',
          phone: selectedContact.phone || '',
          email: selectedContact.email || '',
          notes: selectedContact.notes || '',
          tags: selectedContact.tags,
          segment: selectedContact.segment,
        } : undefined}
        loading={submitting}
        mode={modalMode}
      />
    </div>
  )
}

