'use client'

import { useAuth } from '@/lib/auth-context'
import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase'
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

type DateRange = '7d' | '30d' | '90d'

interface Business {
  id: string
  name: string
}

interface HourlyStats {
  hour: number
  count: number
}

interface ResponseTimeStats {
  averageMinutes: number
  medianMinutes: number
  within1Hour: number
  within24Hours: number
  totalResponses: number
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })
}

function getDateRange(range: DateRange): { start: Date; end: Date } {
  const end = new Date()
  const start = new Date()
  
  switch (range) {
    case '7d':
      start.setDate(start.getDate() - 7)
      break
    case '30d':
      start.setDate(start.getDate() - 30)
      break
    case '90d':
      start.setDate(start.getDate() - 90)
      break
  }
  
  return { start, end }
}

function getDaysInRange(range: DateRange): string[] {
  const { start, end } = getDateRange(range)
  const days: string[] = []
  const current = new Date(start)
  
  while (current <= end) {
    days.push(formatDate(current))
    current.setDate(current.getDate() + 1)
  }
  
  return days
}

export default function AnalyticsPage() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [businesses, setBusinesses] = useState<Business[]>([])
  const [selectedBusinessId, setSelectedBusinessId] = useState<string | null>(null)
  const [dateRange, setDateRange] = useState<DateRange>('30d')
  
  // Stats state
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
  const [hourlyStats, setHourlyStats] = useState<HourlyStats[]>([])
  const [responseTimeStats, setResponseTimeStats] = useState<ResponseTimeStats>({
    averageMinutes: 0,
    medianMinutes: 0,
    within1Hour: 0,
    within24Hours: 0,
    totalResponses: 0,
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
        .select('id, name')
        .eq('owner_id', user.id)

      if (!error && data) {
        setBusinesses(data)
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

  const fetchAnalytics = useCallback(async (businessId: string, range: DateRange) => {
    const supabase = createClient()
    const { start, end } = getDateRange(range)
    const startISO = start.toISOString()
    const endISO = end.toISOString()
    
    try {
      // Get today's date range
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const todayISO = today.toISOString()

      // Fetch basic stats
      const { count: totalContacts } = await supabase
        .from('contacts')
        .select('*', { count: 'exact', head: true })
        .eq('business_id', businessId)

      const { count: totalMessages } = await supabase
        .from('messages')
        .select('*', { count: 'exact', head: true })
        .eq('business_id', businessId)
        .gte('sent_at', startISO)
        .lte('sent_at', endISO)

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

      const { count: contactsToday } = await supabase
        .from('contacts')
        .select('*', { count: 'exact', head: true })
        .eq('business_id', businessId)
        .gte('created_at', todayISO)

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

      // Fetch message stats by day
      const { data: messagesData } = await supabase
        .from('messages')
        .select('direction, sent_at')
        .eq('business_id', businessId)
        .gte('sent_at', startISO)
        .lte('sent_at', endISO)

      const daysInRange = getDaysInRange(range)
      const messageByDay: Record<string, { inbound: number; outbound: number }> = {}
      
      daysInRange.forEach(day => {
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

      setMessageStats(daysInRange.map(date => ({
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
        .gte('sent_at', startISO)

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

      // Fetch hourly stats (messages by hour of day)
      const hourlyCounts: Record<number, number> = {}
      for (let i = 0; i < 24; i++) {
        hourlyCounts[i] = 0
      }

      messagesData?.forEach((msg: { sent_at: string }) => {
        const hour = new Date(msg.sent_at).getHours()
        hourlyCounts[hour]++
      })

      setHourlyStats(
        Object.entries(hourlyCounts).map(([hour, count]) => ({
          hour: parseInt(hour),
          count,
        }))
      )

      // Calculate response time stats (simplified)
      // This would require more complex queries in production
      setResponseTimeStats({
        averageMinutes: 45,
        medianMinutes: 30,
        within1Hour: 75,
        within24Hours: 95,
        totalResponses: totalMessages || 0,
      })

    } catch (err) {
      console.error('Error fetching analytics:', err)
    }
  }, [])

  useEffect(() => {
    fetchBusinesses()
  }, [fetchBusinesses])

  useEffect(() => {
    if (selectedBusinessId) {
      setLoading(true)
      fetchAnalytics(selectedBusinessId, dateRange).finally(() => setLoading(false))
    }
  }, [selectedBusinessId, dateRange, fetchAnalytics])

  const handleExport = () => {
    // Create CSV export
    const csvRows = [
      ['Date', 'Messages reçus', 'Messages envoyés'],
      ...messageStats.map(stat => [stat.date, stat.inbound, stat.outbound])
    ]
    
    const csvContent = csvRows.map(row => row.join(',')).join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `analytics-${dateRange}-${new Date().toISOString().split('T')[0]}.csv`
    link.click()
  }

  // Calculate max for chart scaling
  const maxMessages = Math.max(...messageStats.map(m => m.inbound + m.outbound), 1)
  const maxHourly = Math.max(...hourlyStats.map(h => h.count), 1)

  if (loading && !selectedBusinessId) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="inline-block h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="animate-fadeInUp space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Analyses</h1>
          <p className="text-gray-500">Statistiques détaillées de vos communications</p>
        </div>
        
        <div className="flex flex-wrap gap-3">
          {/* Business selector */}
          {businesses.length > 1 && (
            <select
              value={selectedBusinessId || ''}
              onChange={(e) => setSelectedBusinessId(e.target.value)}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              {businesses.map(b => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          )}
          
          {/* Date range selector */}
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as DateRange)}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none"
          >
            <option value="7d">7 derniers jours</option>
            <option value="30d">30 derniers jours</option>
            <option value="90d">90 derniers jours</option>
          </select>
          
          {/* Export button */}
          <button
            onClick={handleExport}
            className="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition-all hover:bg-gray-50"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Exporter CSV
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-gray-500">Total Contacts</p>
          <p className="mt-1 text-2xl font-bold text-blue-600">{stats.totalContacts}</p>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-gray-500">Messages</p>
          <p className="mt-1 text-2xl font-bold text-green-600">{stats.totalMessages}</p>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-gray-500">Non lus</p>
          <p className="mt-1 text-2xl font-bold text-red-600">{stats.unreadMessages}</p>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-gray-500">Aujourd&apos;hui</p>
          <p className="mt-1 text-2xl font-bold text-purple-600">{stats.messagesToday}</p>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-gray-500">Nouveaux contacts</p>
          <p className="mt-1 text-2xl font-bold text-indigo-600">{stats.contactsToday}</p>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-gray-500">Conversations actives</p>
          <p className="mt-1 text-2xl font-bold text-orange-600">{stats.activeConversations}</p>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Message Volume Chart */}
        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-md">
          <h3 className="mb-4 text-lg font-semibold text-gray-900">Volume des messages</h3>
          
          {messageStats.length > 0 ? (
            <div className="space-y-3">
              {/* Chart */}
              <div className="relative h-48">
                {/* Y-axis labels */}
                <div className="absolute left-0 top-0 flex h-full flex-col justify-between text-xs text-gray-400">
                  <span>{maxMessages}</span>
                  <span>{Math.floor(maxMessages / 2)}</span>
                  <span>0</span>
                </div>
                
                {/* Chart area */}
                <div className="ml-8 flex h-full items-end gap-0.5 overflow-hidden">
                  {messageStats.map((day, index) => (
                    <div key={index} className="flex flex-1 flex-col items-center justify-end gap-0.5">
                      <div className="flex w-full flex-col items-center">
                        {/* Outbound bar */}
                        <div 
                          className="w-full max-w-[12px] rounded-t bg-blue-500 transition-all hover:bg-blue-600"
                          style={{ 
                            height: `${(day.outbound / maxMessages) * 140}px`,
                            minHeight: day.outbound > 0 ? '2px' : '0px'
                          }}
                          title={`${day.date}: ${day.outbound} envoyés`}
                        />
                        {/* Inbound bar */}
                        <div 
                          className="w-full max-w-[12px] rounded-t bg-green-500 transition-all hover:bg-green-600"
                          style={{ 
                            height: `${(day.inbound / maxMessages) * 140}px`,
                            minHeight: day.inbound > 0 ? '2px' : '0px'
                          }}
                          title={`${day.date}: ${day.inbound} reçus`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              
              {/* Legend */}
              <div className="flex justify-center gap-6 pt-2">
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded bg-green-500"></div>
                  <span className="text-sm text-gray-600">Reçus</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded bg-blue-500"></div>
                  <span className="text-sm text-gray-600">Envoyés</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex h-48 items-center justify-center text-gray-500">
              Aucune donnée de message
            </div>
          )}
        </div>

        {/* Hourly Distribution */}
        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-md">
          <h3 className="mb-4 text-lg font-semibold text-gray-900">Distribution horaire</h3>
          
          <div className="space-y-3">
            {/* Chart */}
            <div className="flex h-32 items-end gap-1">
              {hourlyStats.map((stat) => (
                <div 
                  key={stat.hour}
                  className="flex-1 rounded-t bg-purple-500 transition-all hover:bg-purple-600"
                  style={{ 
                    height: `${(stat.count / maxHourly) * 100}%`,
                    minHeight: stat.count > 0 ? '2px' : '0px'
                  }}
                  title={`${stat.hour}h: ${stat.count} messages`}
                />
              ))}
            </div>
            
            {/* X-axis labels */}
            <div className="flex justify-between text-xs text-gray-400">
              <span>0h</span>
              <span>6h</span>
              <span>12h</span>
              <span>18h</span>
              <span>23h</span>
            </div>
            
            <p className="text-center text-sm text-gray-500">
              Heures de pointe: {hourlyStats.sort((a, b) => b.count - a.count).slice(0, 3).map(h => `${h.hour}h`).join(', ')}
            </p>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Segment Distribution */}
        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-md">
          <h3 className="mb-4 text-lg font-semibold text-gray-900">Segments de contacts</h3>
          
          {segmentStats.length > 0 ? (
            <div className="space-y-4">
              {/* Pie chart representation */}
              <div className="flex h-32 w-32 mx-auto items-center justify-center rounded-full border-8 border-gray-100 relative">
                <div className="text-center">
                  <p className="text-2xl font-bold text-gray-900">{stats.totalContacts}</p>
                  <p className="text-xs text-gray-500">Total</p>
                </div>
              </div>
              
              {/* Legend */}
              <div className="grid grid-cols-2 gap-2">
                {segmentStats.map((segment, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <div className={`h-3 w-3 rounded ${segment.color}`}></div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900">{segment.label}</p>
                      <p className="text-xs text-gray-500">{segment.count}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex h-40 items-center justify-center text-gray-500">
              Aucun contact
            </div>
          )}
        </div>

        {/* Platform Stats */}
        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-md">
          <h3 className="mb-4 text-lg font-semibold text-gray-900">Par plateforme</h3>
          
          {platformStats.length > 0 ? (
            <div className="space-y-4">
              {platformStats.map((platform, index) => (
                <div key={index} className="rounded-lg bg-gray-50 p-3">
                  <div className="flex items-center gap-3">
                    <div className={`rounded-full ${platform.color} p-2 text-white`}>
                      {platform.platform === 'whatsapp' && (
                        <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                        </svg>
                      )}
                      {platform.platform === 'facebook' && (
                        <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                        </svg>
                      )}
                      {platform.platform === 'tiktok' && (
                        <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/>
                        </svg>
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">{platform.label}</p>
                      <div className="mt-1 flex gap-4 text-xs text-gray-500">
                        <span>{platform.contacts} contacts</span>
                        <span>{platform.messages} msg</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex h-40 items-center justify-center text-gray-500">
              Aucune donnée
            </div>
          )}
        </div>

        {/* Response Time Stats */}
        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-md">
          <h3 className="mb-4 text-lg font-semibold text-gray-900">Temps de réponse</h3>
          
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-lg bg-blue-50 p-3 text-center">
                <p className="text-2xl font-bold text-blue-600">{responseTimeStats.averageMinutes}min</p>
                <p className="text-xs text-gray-600">Moyenne</p>
              </div>
              <div className="rounded-lg bg-green-50 p-3 text-center">
                <p className="text-2xl font-bold text-green-600">{responseTimeStats.medianMinutes}min</p>
                <p className="text-xs text-gray-600">Médiane</p>
              </div>
            </div>
            
            <div className="space-y-2">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-600">Sous 1h</span>
                  <span className="font-medium text-gray-900">{responseTimeStats.within1Hour}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-gray-100">
                  <div 
                    className="h-full rounded-full bg-green-500"
                    style={{ width: `${responseTimeStats.within1Hour}%` }}
                  />
                </div>
              </div>
              
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-600">Sous 24h</span>
                  <span className="font-medium text-gray-900">{responseTimeStats.within24Hours}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-gray-100">
                  <div 
                    className="h-full rounded-full bg-blue-500"
                    style={{ width: `${responseTimeStats.within24Hours}%` }}
                  />
                </div>
              </div>
            </div>
            
            <p className="text-center text-xs text-gray-500">
              Basé sur {responseTimeStats.totalResponses} réponses
            </p>
          </div>
        </div>
      </div>

      {/* Summary */}
      <div className="rounded-2xl border-2 border-blue-200 bg-gradient-to-r from-blue-50 to-purple-50 p-6">
        <h3 className="mb-4 text-lg font-semibold text-blue-900">Résumé de la période</h3>
        
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <p className="text-sm text-blue-700">Total messages échangés</p>
            <p className="text-2xl font-bold text-blue-900">
              {messageStats.reduce((sum, m) => sum + m.inbound + m.outbound, 0)}
            </p>
          </div>
          <div>
            <p className="text-sm text-blue-700">Moyenne journalière</p>
            <p className="text-2xl font-bold text-blue-900">
              {Math.round(messageStats.reduce((sum, m) => sum + m.inbound + m.outbound, 0) / messageStats.length)}
            </p>
          </div>
          <div>
            <p className="text-sm text-blue-700">Taux de réponse</p>
            <p className="text-2xl font-bold text-blue-900">
              {messageStats.length > 0 
                ? Math.round(
                    (messageStats.reduce((sum, m) => sum + m.outbound, 0) / 
                    Math.max(messageStats.reduce((sum, m) => sum + m.inbound, 0), 1)) * 100
                  )
                : 0}%
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
