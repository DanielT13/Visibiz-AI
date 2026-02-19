'use client'

import { useAuth } from '@/lib/auth-context'
import { useState, useEffect, useCallback, useMemo } from 'react'
import { createClient } from '@/lib/supabase'
import type { Campaign } from '@/types/database'
import dynamic from 'next/dynamic'
import Skeleton, { SkeletonStatsCard, SkeletonCard } from '@/components/ui/Skeleton'
import EmptyState, { EmptyCampaigns } from '@/components/ui/EmptyState'
import CharacterCounter, { WHATSAPP_LIMITS } from '@/components/ui/CharacterCounter'
import Pagination from '@/components/ui/Pagination'

const SendProgress = dynamic(() => import('@/components/campaigns/SendProgress'))
const TemplateSelector = dynamic(() => import('@/components/campaigns/TemplateSelector'))

const ITEMS_PER_PAGE = 10

// ❌”€❌”€❌”€ Types ❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€

interface Business {
    id: string
    name: string
}

interface CreateCampaignData {
    name: string
    messageContent: string
    messageType: 'text' | 'template' | 'image'
    templateName: string
    targetSegment: 'all' | 'new' | 'warm' | 'hot' | 'inactive'
    targetTags: string[]
    scheduledAt: string
}

interface ActiveSendJob {
    campaignId: string
    campaignName: string
    jobId: string
}

// ❌”€❌”€❌”€ Status Helpers ❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: string }> = {
    draft: { label: 'Brouillon', color: 'bg-gray-100 text-gray-700', icon: '📝' },
    scheduled: { label: 'Programmée', color: 'bg-blue-100 text-blue-700', icon: '⏰' },
    sending: { label: 'En cours...', color: 'bg-yellow-100 text-yellow-700', icon: '🚀' },
    sent: { label: 'Envoyée', color: 'bg-green-100 text-green-700', icon: '✅' },
    failed: { label: 'Échouée', color: 'bg-red-100 text-red-700', icon: '❌' },
}

const SEGMENT_OPTIONS = [
    { value: 'all', label: 'Tous les contacts' },
    { value: 'new', label: 'Nouveaux' },
    { value: 'warm', label: 'Tièdes' },
    { value: 'hot', label: 'Chauds 🔥' },
    { value: 'inactive', label: 'Inactifs' },
]

// ❌”€❌”€❌”€ Main Component ❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€

export default function CampaignsPage() {
    const { user } = useAuth()
    const [campaigns, setCampaigns] = useState<Campaign[]>([])
    const [businesses, setBusinesses] = useState<Business[]>([])
    const [selectedBusiness, setSelectedBusiness] = useState<string>('')
    const [loading, setLoading] = useState(true)
    const [showCreateModal, setShowCreateModal] = useState(false)
    const [sendingCampaign, setSendingCampaign] = useState<string | null>(null)
    const [activeSendJob, setActiveSendJob] = useState<ActiveSendJob | null>(null)
    const [statusFilter, setStatusFilter] = useState<string>('all')
    const [showAIGenerator, setShowAIGenerator] = useState(false)
    const [currentPage, setCurrentPage] = useState(1)

    // AI Generator state
    const [aiProductDescription, setAiProductDescription] = useState('')
    const [aiTone, setAiTone] = useState<'casual' | 'professional' | 'urgent'>('casual')
    const [aiGenerating, setAiGenerating] = useState(false)
    const [aiResult, setAiResult] = useState<{ message: string; hashtags: string[]; callToAction: string } | null>(null)
    const [aiFallbackUsed, setAiFallbackUsed] = useState(false)
    const [aiRetryAfterSeconds, setAiRetryAfterSeconds] = useState<number | null>(null)

    // Create campaign state
    const [newCampaign, setNewCampaign] = useState<CreateCampaignData>({
        name: '',
        messageContent: '',
        messageType: 'text',
        templateName: '',
        targetSegment: 'all',
        targetTags: [],
        scheduledAt: '',
    })

    const handleMessageTypeChange = (messageType: CreateCampaignData['messageType']) => {
        setNewCampaign(prev => ({
            ...prev,
            messageType,
            templateName: messageType === 'template' ? prev.templateName : '',
        }))
    }

    // ❌”€❌”€❌”€ Fetch businesses ❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€

    useEffect(() => {
        if (!user) return
        const supabase = createClient()

        async function fetchBusinesses() {
            const { data } = await supabase
                .from('businesses')
                .select('id, name')
                .eq('owner_id', user!.id)

            if (data && data.length > 0) {
                setBusinesses(data)
                setSelectedBusiness(data[0].id)
            }
        }
        fetchBusinesses()
    }, [user])

    // ❌”€❌”€❌”€ Fetch campaigns ❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€

    const fetchCampaigns = useCallback(async () => {
        if (!selectedBusiness) return
        setLoading(true)
        try {
            const res = await fetch(`/api/campaigns?businessId=${selectedBusiness}`)
            const data = await res.json()
            setCampaigns(data.campaigns || [])
        } catch (err) {
            console.error('Error fetching campaigns:', err)
        } finally {
            setLoading(false)
        }
    }, [selectedBusiness])

    useEffect(() => {
        fetchCampaigns()
    }, [fetchCampaigns])

    useEffect(() => {
        const hasLiveCampaigns = campaigns.some((campaign) =>
            campaign.status === 'scheduled' || campaign.status === 'sending'
        )

        if (!activeSendJob && !hasLiveCampaigns) {
            return
        }

        const intervalId = setInterval(() => {
            fetchCampaigns()
        }, 5000)

        return () => clearInterval(intervalId)
    }, [activeSendJob, campaigns, fetchCampaigns])

    // ❌”€❌”€❌”€ Create Campaign ❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€

    const handleCreateCampaign = async () => {
        const isTemplateCampaign = newCampaign.messageType === 'template'
        const hasTextMessage = newCampaign.messageContent.trim().length > 0

        if (!newCampaign.name.trim()) return
        if (isTemplateCampaign && !newCampaign.templateName) return
        if (!isTemplateCampaign && !hasTextMessage) return

        try {
            const res = await fetch('/api/campaigns', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    businessId: selectedBusiness,
                    ...newCampaign,
                    messageContent: newCampaign.messageContent.trim(),
                    templateName: isTemplateCampaign ? newCampaign.templateName : undefined,
                    scheduledAt: newCampaign.scheduledAt || undefined,
                }),
            })

            if (res.ok) {
                setShowCreateModal(false)
                setNewCampaign({
                    name: '',
                    messageContent: '',
                    messageType: 'text',
                    templateName: '',
                    targetSegment: 'all',
                    targetTags: [],
                    scheduledAt: '',
                })
                fetchCampaigns()
            }
        } catch (err) {
            console.error('Error creating campaign:', err)
        }
    }

    // ❌”€❌”€❌”€ Send Campaign ❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€

    const handleSendCampaign = async (campaignId: string, campaignName: string) => {
        if (!confirm('Envoyer cette campagne maintenant ? Les messages seront envoyés à tous les contacts ciblés.')) return

        setSendingCampaign(campaignId)
        try {
            const res = await fetch(`/api/campaigns/${campaignId}/bulk-send`, {
                method: 'POST',
            })

            const data = await res.json()
            if (res.ok && data.jobId) {
                setActiveSendJob({
                    campaignId,
                    campaignName,
                    jobId: data.jobId,
                })
                fetchCampaigns()
                return
            }

            if (data.jobId) {
                setActiveSendJob({
                    campaignId,
                    campaignName,
                    jobId: data.jobId,
                })
                alert('Un envoi est deja en cours pour cette campagne.')
                return
            }

            alert(data.error || 'Erreur lors du demarrage de l envoi')
        } catch (err) {
            console.error('Error sending campaign:', err)
            alert('Erreur lors de l\'envoi')
        } finally {
            setSendingCampaign(null)
        }
    }

    // ❌”€❌”€❌”€ Delete Campaign ❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€

    const handleViewProgress = async (campaignId: string, campaignName: string) => {
        try {
            const res = await fetch(`/api/campaigns/${campaignId}/bulk-send`)
            const data = await res.json()

            if (!res.ok) {
                alert(data.error || 'Impossible de charger la progression')
                return
            }

            if (!data.jobId) {
                alert('Aucun envoi trouve pour cette campagne.')
                return
            }

            setActiveSendJob({
                campaignId,
                campaignName,
                jobId: data.jobId,
            })
        } catch (err) {
            console.error('Error fetching job progress:', err)
            alert('Erreur lors du chargement de la progression')
        }
    }

    const handleDeleteCampaign = async (campaignId: string) => {
        if (!confirm('Supprimer cette campagne ?')) return

        try {
            await fetch(`/api/campaigns/${campaignId}`, { method: 'DELETE' })
            fetchCampaigns()
        } catch (err) {
            console.error('Error deleting campaign:', err)
        }
    }

    // ❌”€❌”€❌”€ AI Generate ❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€

    const handleAIGenerate = async () => {
        if (!aiProductDescription) return
        setAiGenerating(true)
        setAiResult(null)
        setAiFallbackUsed(false)
        setAiRetryAfterSeconds(null)

        try {
            const res = await fetch('/api/ai/generate-marketing', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    productDescription: aiProductDescription,
                    tone: aiTone,
                }),
            })

            const data = await res.json()
            if (res.ok && data.result) {
                setAiResult(data.result)
                setAiFallbackUsed(!!data.fallbackUsed)
                setAiRetryAfterSeconds(typeof data.retryAfterSeconds === 'number' ? data.retryAfterSeconds : null)
            } else {
                alert(data.error || 'Erreur IA')
            }
        } catch (err) {
            console.error('AI generation error:', err)
        } finally {
            setAiGenerating(false)
        }
    }

    const useAIMessage = () => {
        if (aiResult) {
            setNewCampaign(prev => ({
                ...prev,
                messageType: 'text',
                templateName: '',
                messageContent: `${aiResult.message}\n\n${aiResult.callToAction}`,
            }))
            setShowAIGenerator(false)
            setShowCreateModal(true)
        }
    }

    // ❌”€❌”€❌”€ Filtered campaigns ❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€

    const filteredCampaigns = useMemo(() => {
        return statusFilter === 'all'
            ? campaigns
            : campaigns.filter(c => c.status === statusFilter)
    }, [campaigns, statusFilter])

    // Paginated campaigns
    const paginatedCampaigns = useMemo(() => {
        const start = (currentPage - 1) * ITEMS_PER_PAGE
        const end = start + ITEMS_PER_PAGE
        return filteredCampaigns.slice(start, end)
    }, [filteredCampaigns, currentPage])

    // Total pages
    const totalPages = useMemo(() => {
        return Math.ceil(filteredCampaigns.length / ITEMS_PER_PAGE)
    }, [filteredCampaigns.length])

    // Reset to first page when filter changes
    useEffect(() => {
        setCurrentPage(1)
    }, [statusFilter])

    // ❌”€❌”€❌”€ Stats summary ❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€

    const totalSent = campaigns.reduce((acc, c) => acc + (c.sent_count || 0), 0)
    const totalDelivered = campaigns.reduce((acc, c) => acc + (c.delivered_count || 0), 0)
    const totalRead = campaigns.reduce((acc, c) => acc + (c.read_count || 0), 0)
    const totalRecipients = campaigns.reduce((acc, c) => acc + (c.total_recipients || 0), 0)

    // ❌”€❌”€❌”€ Render ❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€

    return (
        <div className="animate-fadeInUp space-y-6">
            {/* Header */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">ðŸ“¢ Campagnes Marketing</h1>
                    <p className="text-gray-500 mt-1">Créez et envoyez des messages WhatsApp en masse</p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={() => setShowAIGenerator(true)}
                        className="rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-purple-200 hover:shadow-xl transition-all"
                    >
                        ❌¨ Générer avec IA
                    </button>
                    <button
                        onClick={() => setShowCreateModal(true)}
                        className="rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-blue-200 hover:shadow-xl transition-all"
                    >
                        + Nouvelle campagne
                    </button>
                </div>
            </div>

            {/* Business selector (if multiple) */}
            {businesses.length > 1 && (
                <select
                    value={selectedBusiness}
                    onChange={(e) => setSelectedBusiness(e.target.value)}
                    className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
                >
                    {businesses.map(b => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                </select>
            )}

            {/* Stats Cards */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100">
                    <p className="text-sm text-gray-500">Total envoyés</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">{totalSent}</p>
                </div>
                <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100">
                    <p className="text-sm text-gray-500">Livrés</p>
                    <p className="text-2xl font-bold text-green-600 mt-1">{totalDelivered}</p>
                    {totalSent > 0 && (
                        <p className="text-xs text-gray-400 mt-1">{((totalDelivered / totalSent) * 100).toFixed(0)}% de livraison</p>
                    )}
                </div>
                <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100">
                    <p className="text-sm text-gray-500">Lus</p>
                    <p className="text-2xl font-bold text-blue-600 mt-1">{totalRead}</p>
                    {totalDelivered > 0 && (
                        <p className="text-xs text-gray-400 mt-1">{((totalRead / totalDelivered) * 100).toFixed(0)}% de lecture</p>
                    )}
                </div>
                <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100">
                    <p className="text-sm text-gray-500">Campagnes</p>
                    <p className="text-2xl font-bold text-purple-600 mt-1">{campaigns.length}</p>
                    <p className="text-xs text-gray-400 mt-1">{totalRecipients} destinataires</p>
                </div>
            </div>

            {/* Status Filter Tabs */}
            <div className="flex gap-2 overflow-x-auto pb-1">
                {[
                    { value: 'all', label: 'Toutes' },
                    { value: 'draft', label: '📝 Brouillons' },
                    { value: 'scheduled', label: '❌° Programmées' },
                    { value: 'sent', label: '✅ Envoyées' },
                    { value: 'failed', label: '❌Œ Échouées' },
                ].map(tab => (
                    <button
                        key={tab.value}
                        onClick={() => setStatusFilter(tab.value)}
                        className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-all ${statusFilter === tab.value
                            ? 'bg-blue-600 text-white shadow'
                            : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-200'
                            }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Campaigns List */}
            {loading ? (
                <div className="space-y-4">
                    {/* Stats skeleton */}
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                        {[1, 2, 3, 4].map((i) => (
                            <SkeletonStatsCard key={i} />
                        ))}
                    </div>
                    {/* Filter tabs skeleton */}
                    <div className="flex gap-2">
                        {[1, 2, 3, 4, 5].map((i) => (
                            <Skeleton key={i} className="h-10 w-24 rounded-lg" />
                        ))}
                    </div>
                    {/* Campaign cards skeleton */}
                    {[1, 2, 3].map((i) => (
                        <SkeletonCard key={i} />
                    ))}
                </div>
            ) : filteredCampaigns.length === 0 ? (
                statusFilter === 'all' ? (
                    <EmptyCampaigns onCreateCampaign={() => setShowCreateModal(true)} />
                ) : (
                    <EmptyState
                        icon="🔍"
                        title="Aucune campagne avec ce statut"
                        description={`Aucune campagne avec le statut "${statusFilter}". Changez le filtre pour voir d'autres campagnes.`}
                    />
                )
            ) : (
                <>
                    <div className="space-y-4">
                        {paginatedCampaigns.map(campaign => {
                        const statusInfo = STATUS_CONFIG[campaign.status] || STATUS_CONFIG.draft
                        const deliveryRate = campaign.sent_count > 0
                            ? ((campaign.delivered_count / campaign.sent_count) * 100).toFixed(0)
                            : '0'
                        const readRate = campaign.delivered_count > 0
                            ? ((campaign.read_count / campaign.delivered_count) * 100).toFixed(0)
                            : '0'

                        return (
                            <div
                                key={campaign.id}
                                className="rounded-2xl bg-white p-6 shadow-sm border border-gray-100 hover:shadow-md transition-all"
                            >
                                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-3 mb-2">
                                            <h3 className="font-semibold text-gray-900 truncate">{campaign.name}</h3>
                                            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${statusInfo.color}`}>
                                                {statusInfo.icon} {statusInfo.label}
                                            </span>
                                        </div>
                                        {campaign.message_type === 'template' && campaign.template_name && (
                                            <p className="text-sm font-medium text-indigo-600">
                                                Template: {campaign.template_name}
                                            </p>
                                        )}
                                        <p className="text-sm text-gray-500 line-clamp-2">{campaign.message_content}</p>
                                        <div className="flex flex-wrap gap-3 mt-3 text-xs text-gray-400">
                                            <span>{campaign.message_type === 'template' ? 'Template' : 'Texte'}</span>
                                            <span>ðŸŽ¯ {SEGMENT_OPTIONS.find(s => s.value === campaign.target_segment)?.label || 'Tous'}</span>
                                            <span>ðŸ‘¥ {campaign.total_recipients} destinataires</span>
                                            {campaign.scheduled_at && (
                                                <span>ðŸ“… {new Date(campaign.scheduled_at).toLocaleString('fr-FR')}</span>
                                            )}
                                            <span>ðŸ“† {new Date(campaign.created_at).toLocaleDateString('fr-FR')}</span>
                                        </div>
                                    </div>

                                    {/* Stats (for sent campaigns) */}
                                    {campaign.status === 'sent' && campaign.sent_count > 0 && (
                                        <div className="flex gap-4 text-center">
                                            <div>
                                                <p className="text-lg font-bold text-gray-900">{campaign.sent_count}</p>
                                                <p className="text-xs text-gray-400">Envoyés</p>
                                            </div>
                                            <div>
                                                <p className="text-lg font-bold text-green-600">{deliveryRate}%</p>
                                                <p className="text-xs text-gray-400">Livrés</p>
                                            </div>
                                            <div>
                                                <p className="text-lg font-bold text-blue-600">{readRate}%</p>
                                                <p className="text-xs text-gray-400">Lus</p>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Actions */}
                                {(campaign.status === 'draft' || campaign.status === 'scheduled') && (
                                    <div className="flex gap-2 mt-4 pt-4 border-t border-gray-100">
                                        <button
                                            onClick={() => handleSendCampaign(campaign.id, campaign.name)}
                                            disabled={sendingCampaign === campaign.id}
                                            className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
                                        >
                                            {sendingCampaign === campaign.id ? '❌³ Envoi en cours...' : '🚀 Envoyer maintenant'}
                                        </button>
                                        <button
                                            onClick={() => handleDeleteCampaign(campaign.id)}
                                            className="rounded-lg bg-red-50 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-100 transition-colors"
                                        >
                                            ðŸ—‘ï¸ Supprimer
                                        </button>
                                    </div>
                                )}

                                {campaign.status === 'sending' && (
                                    <div className="flex gap-2 mt-4 pt-4 border-t border-gray-100">
                                        <button
                                            onClick={() => handleViewProgress(campaign.id, campaign.name)}
                                            className="rounded-lg bg-yellow-500 px-4 py-2 text-sm font-medium text-white hover:bg-yellow-600 transition-colors"
                                        >
                                            Voir progression
                                        </button>
                                    </div>
                                )}
                            </div>
                        )
                    })}
                </div>
                    <Pagination
                        currentPage={currentPage}
                        totalPages={totalPages}
                        totalItems={filteredCampaigns.length}
                        itemsPerPage={ITEMS_PER_PAGE}
                        onPageChange={setCurrentPage}
                    />
                </>
            )}

            {/* ❌”€❌”€❌”€ Create Campaign Modal ❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€ */}
            {activeSendJob && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-2xl">
                        <SendProgress
                            jobId={activeSendJob.jobId}
                            campaignId={activeSendJob.campaignId}
                            onComplete={({ sent, failed }) => {
                                alert(`Envoi termine: ${sent} envoyes, ${failed} echoues`)
                                setActiveSendJob(null)
                                fetchCampaigns()
                            }}
                            onCancel={() => {
                                setActiveSendJob(null)
                                fetchCampaigns()
                            }}
                        />
                    </div>
                </div>
            )}

            {showCreateModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
                        <h2 className="text-xl font-bold text-gray-900 mb-6">Nouvelle campagne</h2>

                        <div className="space-y-4">
                            {/* Name */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Nom de la campagne</label>
                                <input
                                    type="text"
                                    value={newCampaign.name}
                                    onChange={(e) => setNewCampaign(prev => ({ ...prev, name: e.target.value }))}
                                    placeholder="Ex: Promo Noël 2025"
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                />
                            </div>

                            {/* Message type */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Type de message</label>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => handleMessageTypeChange('text')}
                                        className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                                            newCampaign.messageType === 'text'
                                                ? 'border-blue-600 bg-blue-50 text-blue-700'
                                                : 'border-gray-300 text-gray-600 hover:bg-gray-50'
                                        }`}
                                    >
                                        Message texte
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleMessageTypeChange('template')}
                                        className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                                            newCampaign.messageType === 'template'
                                                ? 'border-blue-600 bg-blue-50 text-blue-700'
                                                : 'border-gray-300 text-gray-600 hover:bg-gray-50'
                                        }`}
                                    >
                                        Template WhatsApp
                                    </button>
                                </div>
                            </div>

                            {/* Message */}
                            {newCampaign.messageType === 'template' ? (
                                <div className="space-y-3">
                                    <TemplateSelector
                                        businessId={selectedBusiness}
                                        selectedTemplate={newCampaign.templateName}
                                        onSelect={(template) =>
                                            setNewCampaign(prev => ({
                                                ...prev,
                                                templateName: template.name,
                                                messageContent: template.body,
                                            }))
                                        }
                                    />
                                    {newCampaign.templateName && (
                                        <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3">
                                            <p className="text-xs font-medium text-indigo-700 mb-1">
                                                Template sélectionné: {newCampaign.templateName}
                                            </p>
                                            <p className="text-xs text-indigo-700 line-clamp-3">
                                                {newCampaign.messageContent}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Message <span className="text-gray-400">(utilisez {'{{name}}'} pour personnaliser)</span>
                                    </label>
                                    <textarea
                                        value={newCampaign.messageContent}
                                        onChange={(e) => setNewCampaign(prev => ({ ...prev, messageContent: e.target.value }))}
                                        placeholder="Bonjour {{name}}, découvrez notre nouvelle collection..."
                                        rows={4}
                                        maxLength={WHATSAPP_LIMITS.TEXT_MESSAGE}
                                        className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                    />
                                    <div className="flex justify-end mt-1">
                                        <CharacterCounter 
                                            current={newCampaign.messageContent.length} 
                                            max={WHATSAPP_LIMITS.TEXT_MESSAGE} 
                                        />
                                    </div>
                                </div>
                            )}
                            {/* Target Segment */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Audience cible</label>
                                <select
                                    value={newCampaign.targetSegment}
                                    onChange={(e) => setNewCampaign(prev => ({ ...prev, targetSegment: e.target.value as CreateCampaignData['targetSegment'] }))}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                                >
                                    {SEGMENT_OPTIONS.map(opt => (
                                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Schedule */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Programmer l&apos;envoi <span className="text-gray-400">(optionnel)</span>
                                </label>
                                <input
                                    type="datetime-local"
                                    value={newCampaign.scheduledAt}
                                    onChange={(e) => setNewCampaign(prev => ({ ...prev, scheduledAt: e.target.value }))}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                                />
                                <p className="text-xs text-gray-400 mt-1">
                                    Laissez vide pour créer un brouillon à envoyer manuellement.
                                </p>
                            </div>
                        </div>

                        {/* Modal Actions */}
                        <div className="flex gap-3 mt-6 pt-4 border-t">
                            <button
                                onClick={() => setShowCreateModal(false)}
                                className="flex-1 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                            >
                                Annuler
                            </button>
                            <button
                                onClick={handleCreateCampaign}
                                disabled={
                                    !newCampaign.name.trim() ||
                                    (newCampaign.messageType === 'template'
                                        ? !newCampaign.templateName
                                        : !newCampaign.messageContent.trim())
                                }
                                className="flex-1 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                            >
                                {newCampaign.scheduledAt ? '❌° Programmer' : '📝 Créer le brouillon'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ❌”€❌”€❌”€ AI Generator Modal ❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€❌”€ */}
            {showAIGenerator && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
                        <h2 className="text-xl font-bold text-gray-900 mb-2">❌¨ Générateur IA</h2>
                        <p className="text-sm text-gray-500 mb-6">Décrivez votre produit et l&apos;IA créera un message marketing percutant.</p>

                        <div className="space-y-4">
                            {/* Product Description */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Décrivez votre produit/service</label>
                                <textarea
                                    value={aiProductDescription}
                                    onChange={(e) => setAiProductDescription(e.target.value)}
                                    placeholder="Ex: Pagnes wax de qualité, motifs exclusifs, à partir de 5000 FCFA le yard. Livraison gratuite à Lomé."
                                    rows={3}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                                />
                            </div>

                            {/* Tone */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Ton du message</label>
                                <div className="flex gap-2">
                                    {([
                                        { value: 'casual', label: 'ðŸ˜Š Décontracté' },
                                        { value: 'professional', label: 'ðŸ’¼ Professionnel' },
                                        { value: 'urgent', label: '🔥 Urgent' },
                                    ] as const).map(tone => (
                                        <button
                                            key={tone.value}
                                            onClick={() => setAiTone(tone.value)}
                                            className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition-all ${aiTone === tone.value
                                                ? 'bg-purple-600 text-white shadow'
                                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                                }`}
                                        >
                                            {tone.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Generate Button */}
                            <button
                                onClick={handleAIGenerate}
                                disabled={!aiProductDescription || aiGenerating}
                                className="w-full rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 px-4 py-3 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50 transition-opacity"
                            >
                                {aiGenerating ? '❌³ Génération en cours...' : '❌¨ Générer le message'}
                            </button>

                            {/* AI Result */}
                            {aiResult && (
                                <div className="rounded-xl bg-gray-50 p-4 border border-gray-200">
                                    {aiFallbackUsed && (
                                        <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                                            Quota IA atteint. Message généré en mode secours.
                                            {aiRetryAfterSeconds
                                                ? ` Réessayez dans ${aiRetryAfterSeconds}s pour une génération IA complète.`
                                                : ' Réessayez dans quelques instants pour une génération IA complète.'}
                                        </div>
                                    )}
                                    <p className="text-sm font-medium text-gray-700 mb-2">Message généré :</p>
                                    <div className="rounded-lg bg-white p-3 border text-sm text-gray-800 whitespace-pre-wrap">
                                        {aiResult.message}
                                    </div>
                                    <div className="mt-2 text-sm text-purple-600 font-medium">
                                        {aiResult.callToAction}
                                    </div>
                                    {aiResult.hashtags.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mt-2">
                                            {aiResult.hashtags.map(tag => (
                                                <span key={tag} className="text-xs bg-purple-100 text-purple-600 rounded-full px-2 py-0.5">
                                                    #{tag}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                    <div className="flex gap-2 mt-4">
                                        <button
                                            onClick={handleAIGenerate}
                                            className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50"
                                        >
                                            ðŸ”„ Régénérer
                                        </button>
                                        <button
                                            onClick={useAIMessage}
                                            className="flex-1 rounded-lg bg-green-600 px-3 py-2 text-sm font-medium text-white hover:bg-green-700"
                                        >
                                            ✅ Utiliser ce message
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Close */}
                        <button
                            onClick={() => {
                                setShowAIGenerator(false)
                                setAiResult(null)
                                setAiFallbackUsed(false)
                                setAiRetryAfterSeconds(null)
                            }}
                            className="w-full mt-4 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                        >
                            Fermer
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
