'use client'

import { useAuth } from '@/lib/auth-context'
import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import CreateBusinessModal, { CreateBusinessFormData } from '@/components/dashboard/CreateBusinessModal'
import {
  DashboardStats,
  MessageStats,
  PlatformStats,
  SegmentStats,
  SEGMENT_COLORS,
  SEGMENT_LABELS,
  PLATFORM_COLORS
} from '@/types/analytics'
import { PLATFORM_LABELS } from '@/types/business'
import StatsCards from '@/components/dashboard/StatsCards'
import MessageActivityChart from '@/components/dashboard/MessageActivityChart'
import SegmentChart from '@/components/dashboard/SegmentChart'
import PlatformStatsCard from '@/components/dashboard/PlatformStatsCard'
import QuickActions from '@/components/dashboard/QuickActions'
import { triggerOnboardingRefresh } from '@/lib/onboarding-client'
import { useOnboardingNextStep } from '@/lib/useOnboardingNextStep'

interface Business {
  id: string
  name: string
  plan: string
  status: string
}

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
}

function formatSupabaseError(message: string) {
  if (message.toLowerCase().includes('duplicate key')) {
    return 'Une entreprise avec ce nom existe deja. Essayez un autre nom.'
  }
  return 'Impossible de creer l entreprise. Reessayez dans quelques instants.'
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })
}

function getLast7Days(): string[] {
  const days: string[] = []
  for (let i = 6; i >= 0; i--) {
    const date = new Date()
    date.setDate(date.getDate() - i)
    days.push(formatDate(date))
  }
  return days
}

export default function DashboardPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [businesses, setBusinesses] = useState<Business[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [creatingBusiness, setCreatingBusiness] = useState(false)

  // Analytics state
  const [stats, setStats] = useState<DashboardStats>({
    totalContacts: 0,
    totalMessages: 0,
    unreadMessages: 0,
    messagesToday: 0,
    contactsToday: 0,
    activeConversations: 0,
  })
  const [messageStats, setMessageStats] = useState<MessageStats[]>([])
  const [platformStats, setPlatformStats] = useState<PlatformStats[]>([])
  const [segmentStats, setSegmentStats] = useState<SegmentStats[]>([])
  const [selectedBusinessId, setSelectedBusinessId] = useState<string | null>(null)
  const { nextStep: onboardingNextStep } = useOnboardingNextStep({
    enabled: !!user,
    refreshKey: `business-count:${businesses.length}`,
    hideReady: true,
  })

  const fetchBusinesses = useCallback(async () => {
    if (!user) {
      setLoading(false)
      return
    }

    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('businesses')
        .select('*')
        .eq('owner_id', user.id)

      if (!error && data) {
        setBusinesses(data || [])
        if (data.length > 0) {
          setSelectedBusinessId(data[0].id)
        }
      }
    } catch (err) {
      console.error('Error fetching businesses:', err)
    } finally {
      setLoading(false)
    }
  }, [user])

  const fetchAnalytics = useCallback(async (businessId: string) => {
    const supabase = createClient()

    try {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const todayISO = today.toISOString()

      const sevenDaysAgo = new Date()
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
      sevenDaysAgo.setHours(0, 0, 0, 0)
      const sevenDaysAgoISO = sevenDaysAgo.toISOString()

      const { count: totalContacts } = await supabase
        .from('contacts')
        .select('*', { count: 'exact', head: true })
        .eq('business_id', businessId)

      const { count: contactsToday } = await supabase
        .from('contacts')
        .select('*', { count: 'exact', head: true })
        .eq('business_id', businessId)
        .gte('created_at', todayISO)

      const { count: totalMessages } = await supabase
        .from('messages')
        .select('*', { count: 'exact', head: true })
        .eq('business_id', businessId)

      const { count: unreadMessages } = await supabase
        .from('messages')
        .select('*', { count: 'exact', head: true })
        .eq('business_id', businessId)
        .eq('direction', 'inbound')
        .is('read_at', null)

      const { count: messagesToday } = await supabase
        .from('messages')
        .select('*', { count: 'exact', head: true })
        .eq('business_id', businessId)
        .gte('sent_at', todayISO)

      const { data: unreadContacts } = await supabase
        .from('messages')
        .select('contact_id')
        .eq('business_id', businessId)
        .eq('direction', 'inbound')
        .is('read_at', null)

      const activeConversations = new Set(unreadContacts?.map((m: { contact_id: string }) => m.contact_id) || []).size

      setStats({
        totalContacts: totalContacts || 0,
        totalMessages: totalMessages || 0,
        unreadMessages: unreadMessages || 0,
        messagesToday: messagesToday || 0,
        contactsToday: contactsToday || 0,
        activeConversations,
      })

      // Fetch message stats for last 7 days
      const { data: messagesData } = await supabase
        .from('messages')
        .select('direction, sent_at')
        .eq('business_id', businessId)
        .gte('sent_at', sevenDaysAgoISO)

      const last7Days = getLast7Days()
      const messageByDay: Record<string, { inbound: number; outbound: number }> = {}

      last7Days.forEach(day => {
        messageByDay[day] = { inbound: 0, outbound: 0 }
      })

      messagesData?.forEach((msg: { direction: string; sent_at: string }) => {
        const day = formatDate(new Date(msg.sent_at))
        if (messageByDay[day]) {
          if (msg.direction === 'inbound') {
            messageByDay[day].inbound++
          } else {
            messageByDay[day].outbound++
          }
        }
      })

      setMessageStats(last7Days.map(date => ({
        date,
        inbound: messageByDay[date].inbound,
        outbound: messageByDay[date].outbound,
      })))

      // Fetch platform stats
      const { data: contactsByPlatform } = await supabase
        .from('contacts')
        .select('platform')
        .eq('business_id', businessId)

      const { data: messagesByPlatform } = await supabase
        .from('messages')
        .select('platform')
        .eq('business_id', businessId)

      const platformCounts: Record<string, { contacts: number; messages: number }> = {}

      contactsByPlatform?.forEach((c: { platform: string }) => {
        if (!platformCounts[c.platform]) {
          platformCounts[c.platform] = { contacts: 0, messages: 0 }
        }
        platformCounts[c.platform].contacts++
      })

      messagesByPlatform?.forEach((m: { platform: string }) => {
        if (!platformCounts[m.platform]) {
          platformCounts[m.platform] = { contacts: 0, messages: 0 }
        }
        platformCounts[m.platform].messages++
      })

      setPlatformStats(
        Object.entries(platformCounts).map(([platform, counts]) => ({
          platform,
          contacts: counts.contacts,
          messages: counts.messages,
          label: PLATFORM_LABELS[platform] || platform,
          color: PLATFORM_COLORS[platform] || 'bg-gray-500',
        }))
      )

      // Fetch segment stats
      const { data: contactsBySegment } = await supabase
        .from('contacts')
        .select('segment')
        .eq('business_id', businessId)

      const segmentCounts: Record<string, number> = {}
      contactsBySegment?.forEach((c: { segment: string | null }) => {
        const segment = c.segment || 'new'
        segmentCounts[segment] = (segmentCounts[segment] || 0) + 1
      })

      setSegmentStats(
        Object.entries(segmentCounts).map(([segment, count]) => ({
          segment,
          count,
          label: SEGMENT_LABELS[segment] || segment,
          color: SEGMENT_COLORS[segment] || 'bg-gray-500',
        }))
      )

    } catch (err) {
      console.error('Error fetching analytics:', err)
    }
  }, [])

  useEffect(() => {
    fetchBusinesses()
  }, [fetchBusinesses])

  useEffect(() => {
    if (selectedBusinessId) {
      fetchAnalytics(selectedBusinessId)
    }
  }, [selectedBusinessId, fetchAnalytics])

  const openCreateModal = () => setIsCreateModalOpen(true)
  const closeCreateModal = () => { if (!creatingBusiness) setIsCreateModalOpen(false) }

  const handleCreateBusiness = async ({ name }: CreateBusinessFormData) => {
    if (!user) {
      throw new Error('Session invalide. Reconnectez-vous.')
    }

    const supabase = createClient()
    const baseSlug = slugify(name) || 'entreprise'
    const uniqueSuffix = Math.random().toString(36).slice(2, 7)

    setCreatingBusiness(true)

    try {
      const { data, error } = await supabase
        .from('businesses')
        .insert({
          owner_id: user.id,
          name: name.trim(),
          slug: `${baseSlug}-${uniqueSuffix}`,
          plan: 'free',
          status: 'active',
        })
        .select()
        .single()

      if (error) {
        throw new Error(formatSupabaseError(error.message))
      }

      if (data) {
        setBusinesses(prev => [...prev, data])
        triggerOnboardingRefresh()
        router.push(`/dashboard/business/${data.id}`)
      }
    } finally {
      setCreatingBusiness(false)
    }
  }

  return (
    <div className="animate-fadeInUp space-y-8">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 px-6 py-8 text-white shadow-lg">
        <h1 className="mb-2 text-4xl font-bold">Bienvenue, {user?.email?.split('@')[0]}!</h1>
        <p className="text-blue-100">Gerez vos entreprises et vos clients en un seul endroit</p>
      </div>

      {onboardingNextStep && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm font-semibold text-amber-800">Prochaine action recommandee</p>
              <p className="text-sm text-amber-700 mt-1">{onboardingNextStep.message}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {onboardingNextStep.checklist.map((step) => (
                  <span
                    key={step.key}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${step.completed
                      ? 'bg-green-100 text-green-700'
                      : 'bg-white text-amber-700 border border-amber-200'
                      }`}
                  >
                    {step.completed ? 'OK' : 'TODO'} {step.label}
                  </span>
                ))}
              </div>
            </div>
            <Link
              href={onboardingNextStep.route}
              className="inline-flex items-center justify-center rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-600 transition-colors"
            >
              Continuer
            </Link>
          </div>
        </div>
      )}

      <StatsCards businessCount={businesses.length} stats={stats} />

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <MessageActivityChart messageStats={messageStats} />
        <SegmentChart segmentStats={segmentStats} totalContacts={stats.totalContacts} />
      </div>

      <PlatformStatsCard platformStats={platformStats} />

      {/* Businesses List */}
      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-md">
        <div className="flex items-center justify-between border-b border-gray-200 bg-gradient-to-r from-gray-50 to-white p-6">
          <h2 className="text-2xl font-bold text-gray-900">Mes entreprises</h2>
          <button
            type="button"
            onClick={openCreateModal}
            className="rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-3 font-semibold text-white transition-all duration-300 hover:scale-105 hover:shadow-lg"
          >
            + Nouvelle entreprise
          </button>
        </div>

        {loading ? (
          <div className="p-12 text-center">
            <div className="inline-block h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600"></div>
            <p className="mt-4 text-gray-500">Chargement...</p>
          </div>
        ) : businesses.length === 0 ? (
          <div className="p-16 text-center">
            <p className="mb-6 text-lg text-gray-600">Aucune entreprise creee</p>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-block rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 px-8 py-4 font-semibold text-white transition-all duration-300 hover:scale-105 hover:shadow-lg"
            >
              + Creer votre premiere entreprise
            </button>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {businesses.map(business => (
              <Link
                key={business.id}
                href={`/dashboard/business/${business.id}`}
                className="group flex items-center justify-between p-6 transition-all duration-300 hover:bg-gradient-to-r hover:from-blue-50 hover:to-purple-50"
              >
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 transition group-hover:text-blue-600">{business.name}</h3>
                  <p className="mt-1 text-sm text-gray-600">
                    Plan: <span className="capitalize font-medium text-gray-900">{business.plan}</span>
                  </p>
                </div>
                <div className="text-right">
                  <span className={`inline-block rounded-full px-4 py-2 text-sm font-semibold transition-all group-hover:scale-110 ${business.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                    }`}>
                    {business.status === 'active' ? 'Actif' : 'Inactif'}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <QuickActions onboardingNextStep={onboardingNextStep} />

      <CreateBusinessModal
        isOpen={isCreateModalOpen}
        onClose={closeCreateModal}
        onSubmit={handleCreateBusiness}
        loading={creatingBusiness}
      />
    </div>
  )
}
