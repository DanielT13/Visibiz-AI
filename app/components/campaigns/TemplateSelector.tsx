'use client'

/**
 * Template Selector Component
 * 
 * UI for selecting WhatsApp message templates
 * Shows default templates and custom business templates
 */

import { useState, useEffect, useCallback } from 'react'
import { WhatsAppTemplate, DefaultTemplate, TemplateCategory } from '@/types/scheduling'

interface TemplateSelectorProps {
    businessId: string
    selectedTemplate?: string
    onSelect: (template: { name: string; body: string; variables: unknown[] }) => void
    onCreateTemplate?: () => void
    language?: string
}

export default function TemplateSelector({
    businessId,
    selectedTemplate,
    onSelect,
    onCreateTemplate,
    language = 'fr',
}: TemplateSelectorProps) {
    const [defaultTemplates, setDefaultTemplates] = useState<DefaultTemplate[]>([])
    const [customTemplates, setCustomTemplates] = useState<WhatsAppTemplate[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [activeCategory, setActiveCategory] = useState<TemplateCategory | 'all'>('all')
    const [searchQuery, setSearchQuery] = useState('')

    const fetchTemplates = useCallback(async () => {
        setLoading(true)
        setError(null)
        try {
            const fetchErrors: string[] = []

            // Fetch default templates
            const defaultRes = await fetch(`/api/templates/default?language=${encodeURIComponent(language)}`)
            if (defaultRes.ok) {
                const data = await defaultRes.json()
                setDefaultTemplates(data.templates || [])
            } else {
                setDefaultTemplates([])
                fetchErrors.push('Impossible de charger les templates par defaut.')
            }

            // Fetch custom templates
            if (businessId) {
                const customRes = await fetch(`/api/templates?businessId=${businessId}&language=${encodeURIComponent(language)}`)
                if (customRes.ok) {
                    const data = await customRes.json()
                    setCustomTemplates(data.templates || [])
                } else {
                    setCustomTemplates([])
                    fetchErrors.push('Impossible de charger vos templates personnalises.')
                }
            } else {
                setCustomTemplates([])
            }

            if (fetchErrors.length > 0) {
                setError(fetchErrors[0])
            }
        } catch (error) {
            console.error('Error fetching templates:', error)
            setError('Erreur reseau. Verifiez votre connexion puis reessayez.')
        } finally {
            setLoading(false)
        }
    }, [businessId, language])

    useEffect(() => {
        fetchTemplates()
    }, [fetchTemplates])

    const getCategoryLabel = (category: TemplateCategory): string => {
        switch (category) {
            case 'MARKETING': return 'Marketing'
            case 'UTILITY': return 'Utilitaire'
            case 'AUTHENTICATION': return 'Authentification'
            default: return category
        }
    }

    const getCategoryColor = (category: TemplateCategory): string => {
        switch (category) {
            case 'MARKETING': return 'bg-purple-100 text-purple-700'
            case 'UTILITY': return 'bg-blue-100 text-blue-700'
            case 'AUTHENTICATION': return 'bg-gray-100 text-gray-700'
            default: return 'bg-gray-100 text-gray-700'
        }
    }

    const filterTemplates = <T extends { category: string; template_name: string; body: string }>(
        templates: T[]
    ): T[] => {
        return templates.filter(t => {
            const matchesCategory = activeCategory === 'all' || t.category === activeCategory
            const matchesSearch = !searchQuery || 
                t.template_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                t.body.toLowerCase().includes(searchQuery.toLowerCase())
            return matchesCategory && matchesSearch
        })
    }

    const filteredDefaultTemplates = filterTemplates(defaultTemplates)
    const filteredCustomTemplates = filterTemplates(customTemplates)
    const totalResults = filteredDefaultTemplates.length + filteredCustomTemplates.length

    const renderTemplateCard = (
        template: DefaultTemplate | WhatsAppTemplate,
        isDefault: boolean = false
    ) => {
        const isSelected = selectedTemplate === template.template_name
        const variables = template.variables || []
        const bodyPreview = template.body.substring(0, 100) + (template.body.length > 100 ? '...' : '')

        return (
            <div
                key={template.template_name}
                onClick={() => onSelect({
                    name: template.template_name,
                    body: template.body,
                    variables: variables,
                })}
                className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                    isSelected
                        ? 'border-green-500 bg-green-50'
                        : 'border-gray-200 hover:border-green-300 hover:bg-gray-50'
                }`}
            >
                <div className="flex items-start justify-between mb-2">
                    <h4 className="font-medium text-gray-900">{template.template_name}</h4>
                    <div className="flex gap-2">
                        {isDefault && (
                            <span className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                                Par dÃ©faut
                            </span>
                        )}
                        <span className={`text-xs px-2 py-0.5 rounded ${getCategoryColor(template.category as TemplateCategory)}`}>
                            {getCategoryLabel(template.category as TemplateCategory)}
                        </span>
                    </div>
                </div>

                <p className="text-sm text-gray-600 mb-2">{bodyPreview}</p>

                {variables.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                        {variables.map((v: { position: number; name: string }, i: number) => (
                            <span
                                key={i}
                                className="text-xs px-2 py-0.5 rounded bg-blue-50 text-blue-600"
                            >
                                {`{{${v.position}}}`} {v.name}
                            </span>
                        ))}
                    </div>
                )}

                {'is_togo_optimized' in template && template.is_togo_optimized && (
                    <div className="mt-2 flex items-center gap-1 text-xs text-green-600">
                        <span>OptimisÃ© pour le Togo</span>
                    </div>
                )}

                {'meta_status' in template && (
                    <div className="mt-2 flex items-center gap-2">
                        <span className={`text-xs px-2 py-0.5 rounded ${
                            template.meta_status === 'approved' ? 'bg-green-100 text-green-700' :
                            template.meta_status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                            template.meta_status === 'pending_deletion' ? 'bg-gray-200 text-gray-700' :
                            'bg-red-100 text-red-700'
                        }`}>
                            {template.meta_status === 'approved' ? 'ApprouvÃ©' :
                             template.meta_status === 'pending' ? 'En attente' :
                             template.meta_status === 'pending_deletion' ? 'Suppression en attente' :
                             'RejetÃ©'}
                        </span>
                    </div>
                )}
            </div>
        )
    }

    return (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
            {/* Header */}
            <div className="p-4 border-b border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900 mb-3">
                    Choisir un template
                </h3>

                {/* Search */}
                <div className="relative mb-3">
                    <input
                        type="text"
                        placeholder="Rechercher un template..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className="absolute inset-y-0 right-2 my-auto h-7 w-7 rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                            aria-label="Effacer la recherche"
                        >
                            x
                        </button>
                    )}
                </div>

                {/* Category filters */}
                <div className="flex gap-2 overflow-x-auto pb-1">
                    {['all', 'MARKETING', 'UTILITY'].map((cat) => (
                        <button
                            key={cat}
                            onClick={() => setActiveCategory(cat as TemplateCategory | 'all')}
                            className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                                activeCategory === cat
                                    ? 'bg-green-600 text-white'
                                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                            }`}
                        >
                            {cat === 'all' ? 'Tous' : getCategoryLabel(cat as TemplateCategory)}
                        </button>
                    ))}
                </div>

                <p className="mt-2 text-xs text-gray-500">
                    {totalResults} template{totalResults > 1 ? 's' : ''} trouve{totalResults > 1 ? 's' : ''}
                </p>
            </div>

            {/* Template list */}
            <div className="p-4 max-h-96 overflow-y-auto">
                {error && (
                    <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3">
                        <p className="text-sm text-red-700">{error}</p>
                        <button
                            type="button"
                            onClick={fetchTemplates}
                            className="mt-2 rounded-md border border-red-300 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                        >
                            Reessayer
                        </button>
                    </div>
                )}

                {loading ? (
                    <div className="space-y-3 py-2">
                        {[1, 2, 3].map((item) => (
                            <div
                                key={item}
                                className="h-20 animate-pulse rounded-lg border border-gray-200 bg-gray-100"
                            />
                        ))}
                    </div>
                ) : (
                    <div className="space-y-3">
                        {/* Default templates */}
                        {filteredDefaultTemplates.map(t => renderTemplateCard(t, true))}

                        {/* Custom templates */}
                        {customTemplates.length > 0 && (
                            <>
                                <h4 className="text-sm font-medium text-gray-500 pt-2">
                                    Vos templates personnalisÃ©s
                                </h4>
                                {filteredCustomTemplates.map(t => renderTemplateCard(t, false))}
                            </>
                        )}

                        {/* Empty state */}
                        {totalResults === 0 && (
                            <div className="text-center py-8 text-gray-500">
                                <p>Aucun template trouvÃ©</p>
                                {searchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery('')}
                                        className="mt-2 text-sm text-green-700 hover:text-green-800"
                                    >
                                        Effacer la recherche
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-gray-200">
                <button
                    onClick={onCreateTemplate}
                    disabled={!onCreateTemplate}
                    className="w-full px-4 py-2 border border-dashed border-green-500 text-green-600 rounded-lg hover:bg-green-50 transition-colors text-sm"
                >
                    + CrÃ©er un nouveau template
                </button>
            </div>
        </div>
    )
}

