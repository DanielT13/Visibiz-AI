'use client'

import { useAuth } from '@/lib/auth-context'
import { createClient } from '@/lib/supabase'
import { useCallback, useEffect, useState } from 'react'
import type { MetaApprovalStatus, TemplateCategory, WhatsAppTemplate } from '@/types/scheduling'
import { triggerOnboardingRefresh } from '@/lib/onboarding-client'
import Skeleton, { SkeletonCard } from '@/components/ui/Skeleton'
import { EmptyTemplates } from '@/components/ui/EmptyState'
import CharacterCounter, { WHATSAPP_LIMITS } from '@/components/ui/CharacterCounter'

interface Business {
    id: string
    name: string
}

interface TemplateForm {
    templateName: string
    body: string
    category: TemplateCategory
    language: string
    metaStatus: MetaApprovalStatus
}

const DEFAULT_FORM: TemplateForm = {
    templateName: '',
    body: '',
    category: 'MARKETING',
    language: 'fr',
    metaStatus: 'pending',
}

function normalizeTemplateName(value: string): string {
    return value
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '_')
        .replace(/[^a-z0-9_]/g, '')
}

function getBodyVariables(body: string) {
    const matches = body.matchAll(/\{\{\s*(\d+)\s*\}\}/g)
    const positions = new Set<number>()
    for (const match of matches) {
        const position = Number(match[1])
        if (Number.isInteger(position) && position > 0) positions.add(position)
    }
    return Array.from(positions)
        .sort((a, b) => a - b)
        .map((position) => ({ position, name: `variable_${position}` }))
}

export default function TemplatesPage() {
    const { user } = useAuth()
    const supabase = createClient()

    const [businesses, setBusinesses] = useState<Business[]>([])
    const [selectedBusiness, setSelectedBusiness] = useState('')
    const [templates, setTemplates] = useState<WhatsAppTemplate[]>([])
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState('')
    const [search, setSearch] = useState('')
    const [statusFilter, setStatusFilter] = useState<'all' | MetaApprovalStatus>('all')
    const [languageFilter, setLanguageFilter] = useState<'all' | 'fr' | 'ee' | 'kab'>('all')

    const [showModal, setShowModal] = useState(false)
    const [editingId, setEditingId] = useState<string | null>(null)
    const [form, setForm] = useState<TemplateForm>(DEFAULT_FORM)
    const [saving, setSaving] = useState(false)

    useEffect(() => {
        const userId = user?.id
        if (!userId) return

        async function loadBusinesses() {
            const { data } = await supabase
                .from('businesses')
                .select('id, name')
                .eq('owner_id', userId)

            const rows = (data || []) as Business[]
            setBusinesses(rows)
            if (rows.length > 0) setSelectedBusiness(rows[0].id)
        }

        loadBusinesses()
    }, [supabase, user])

    const fetchTemplates = useCallback(async () => {
        if (!selectedBusiness) {
            setTemplates([])
            setLoading(false)
            return
        }

        setLoading(true)
        setLoadError('')
        const params = new URLSearchParams()
        params.set('businessId', selectedBusiness)
        if (languageFilter !== 'all') params.set('language', languageFilter)
        if (statusFilter !== 'all') params.set('metaStatus', statusFilter)
        if (search.trim()) params.set('search', search.trim())

        try {
            const response = await fetch(`/api/templates?${params.toString()}`)
            const data = await response.json()
            if (!response.ok) {
                setLoadError(data.error || 'Erreur lors du chargement des templates')
                setTemplates([])
                return
            }
            setTemplates(data.templates || [])
        } catch (error) {
            console.error('Error loading templates:', error)
            setLoadError('Erreur reseau lors du chargement des templates')
            setTemplates([])
        } finally {
            setLoading(false)
        }
    }, [languageFilter, search, selectedBusiness, statusFilter])

    useEffect(() => {
        fetchTemplates()
    }, [fetchTemplates])

    const openCreate = () => {
        setEditingId(null)
        setForm(DEFAULT_FORM)
        setShowModal(true)
    }

    const openEdit = (template: WhatsAppTemplate) => {
        setEditingId(template.id)
        setForm({
            templateName: template.template_name,
            body: template.body,
            category: template.category,
            language: template.language || 'fr',
            metaStatus: template.meta_status,
        })
        setShowModal(true)
    }

    const saveTemplate = async () => {
        if (!selectedBusiness || !form.templateName.trim() || !form.body.trim()) return

        const payload = {
            templateName: normalizeTemplateName(form.templateName),
            body: form.body.trim(),
            category: form.category,
            language: form.language,
            metaStatus: form.metaStatus,
            variables: getBodyVariables(form.body),
            buttons: [],
        }

        setSaving(true)
        try {
            const response = await fetch(editingId ? `/api/templates/${editingId}` : '/api/templates', {
                method: editingId ? 'PATCH' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(editingId ? payload : { businessId: selectedBusiness, ...payload }),
            })

            if (!response.ok) {
                const data = await response.json()
                alert(data.error || 'Erreur lors de l enregistrement')
                return
            }

            setShowModal(false)
            fetchTemplates()
            triggerOnboardingRefresh()
        } catch (error) {
            console.error('Error saving template:', error)
            alert('Erreur reseau')
        } finally {
            setSaving(false)
        }
    }

    const deleteTemplate = async (id: string, name: string) => {
        if (!confirm(`Supprimer ${name} ?`)) return
        const response = await fetch(`/api/templates/${id}`, { method: 'DELETE' })
        if (!response.ok) {
            const data = await response.json()
            alert(data.error || 'Suppression impossible')
            return
        }
        fetchTemplates()
        triggerOnboardingRefresh()
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Templates WhatsApp</h1>
                    <p className="text-sm text-gray-500">CRUD des templates marketing.</p>
                </div>
                <button onClick={openCreate} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
                    + Nouveau template
                </button>
            </div>

            {businesses.length > 1 && (
                <select
                    value={selectedBusiness}
                    onChange={(event) => setSelectedBusiness(event.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                >
                    {businesses.map((business) => (
                        <option key={business.id} value={business.id}>{business.name}</option>
                    ))}
                </select>
            )}

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <input
                    type="text"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Rechercher..."
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
                <select
                    value={languageFilter}
                    onChange={(event) => setLanguageFilter(event.target.value as 'all' | 'fr' | 'ee' | 'kab')}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                >
                    <option value="all">Toutes langues</option>
                    <option value="fr">fr</option>
                    <option value="ee">ee</option>
                    <option value="kab">kab</option>
                </select>
                <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value as 'all' | MetaApprovalStatus)}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                >
                    <option value="all">Tous statuts</option>
                    <option value="approved">Approuve</option>
                    <option value="pending">En attente</option>
                    <option value="rejected">Rejete</option>
                    <option value="pending_deletion">Suppression en attente</option>
                </select>
                <button onClick={fetchTemplates} className="rounded-lg border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50">
                    Rafraichir
                </button>
            </div>

            {loadError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {loadError}
                </div>
            )}

            {loading ? (
                <div className="space-y-4">
                    {/* Header skeleton */}
                    <div className="flex items-center justify-between">
                        <div>
                            <Skeleton className="h-7 w-48 mb-1" />
                            <Skeleton className="h-4 w-36" />
                        </div>
                        <Skeleton className="h-10 w-32 rounded-lg" />
                    </div>
                    {/* Filters skeleton */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                        {[1, 2, 3, 4].map((i) => (
                            <Skeleton key={i} className="h-10 rounded-lg" />
                        ))}
                    </div>
                    {/* Templates grid skeleton */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {[1, 2, 3, 4].map((i) => (
                            <SkeletonCard key={i} />
                        ))}
                    </div>
                </div>
            ) : templates.length === 0 ? (
                <EmptyTemplates onCreateTemplate={openCreate} />
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {templates.map((template) => (
                        <div key={template.id} className="rounded-xl border border-gray-200 bg-white p-4">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h3 className="font-semibold text-gray-900">{template.template_name}</h3>
                                    <p className="text-xs text-gray-500">{template.category} | {template.language} | {template.meta_status}</p>
                                </div>
                                <div className="flex gap-2">
                                    <button onClick={() => openEdit(template)} className="rounded border border-gray-300 px-2 py-1 text-xs hover:bg-gray-50">Modifier</button>
                                    <button onClick={() => deleteTemplate(template.id, template.template_name)} className="rounded border border-red-200 bg-red-50 px-2 py-1 text-xs text-red-700 hover:bg-red-100">Supprimer</button>
                                </div>
                            </div>
                            <p className="mt-3 text-sm text-gray-600 line-clamp-3">{template.body}</p>
                        </div>
                    ))}
                </div>
            )}

            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl">
                        <h2 className="text-lg font-semibold text-gray-900 mb-4">{editingId ? 'Modifier template' : 'Nouveau template'}</h2>
                        <div className="space-y-3">
                            <input
                                type="text"
                                value={form.templateName}
                                onChange={(event) => setForm((prev) => ({ ...prev, templateName: event.target.value }))}
                                placeholder="Nom template"
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                            <textarea
                                value={form.body}
                                onChange={(event) => setForm((prev) => ({ ...prev, body: event.target.value }))}
                                placeholder="Message avec {{1}} {{2}}"
                                rows={5}
                                maxLength={WHATSAPP_LIMITS.TEMPLATE_BODY}
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                            <div className="flex justify-end -mt-1 mb-2">
                                <CharacterCounter 
                                    current={form.body.length} 
                                    max={WHATSAPP_LIMITS.TEMPLATE_BODY} 
                                />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <select value={form.category} onChange={(event) => setForm((prev) => ({ ...prev, category: event.target.value as TemplateCategory }))} className="rounded-lg border border-gray-300 px-2 py-2 text-sm">
                                    <option value="MARKETING">MARKETING</option>
                                    <option value="UTILITY">UTILITY</option>
                                    <option value="AUTHENTICATION">AUTHENTICATION</option>
                                </select>
                                <select value={form.language} onChange={(event) => setForm((prev) => ({ ...prev, language: event.target.value }))} className="rounded-lg border border-gray-300 px-2 py-2 text-sm">
                                    <option value="fr">fr</option>
                                    <option value="ee">ee</option>
                                    <option value="kab">kab</option>
                                </select>
                                <select value={form.metaStatus} onChange={(event) => setForm((prev) => ({ ...prev, metaStatus: event.target.value as MetaApprovalStatus }))} className="rounded-lg border border-gray-300 px-2 py-2 text-sm">
                                    <option value="pending">pending</option>
                                    <option value="approved">approved</option>
                                    <option value="rejected">rejected</option>
                                </select>
                            </div>
                        </div>
                        <div className="mt-5 flex gap-2">
                            <button onClick={() => setShowModal(false)} className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50">Annuler</button>
                            <button onClick={saveTemplate} disabled={saving} className="flex-1 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
                                {saving ? 'Enregistrement...' : 'Enregistrer'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
