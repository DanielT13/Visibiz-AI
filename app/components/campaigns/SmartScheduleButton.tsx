'use client'

/**
 * Smart Schedule Component
 * 
 * UI for AI-powered campaign scheduling with:
 * - Best time recommendation display
 * - Confidence indicator
 * - Alternative times selection
 * - Manual override option
 */

import { useState, useEffect } from 'react'
import { SchedulingRecommendation, SchedulingResponse } from '@/types/scheduling'

interface SmartScheduleProps {
    businessId: string
    campaignId: string
    onScheduled?: (result: { scheduledAt: string; formattedTime: string }) => void
    onCancel?: () => void
}

export default function SmartSchedule({
    businessId,
    campaignId,
    onScheduled,
    onCancel,
}: SmartScheduleProps) {
    const [recommendation, setRecommendation] = useState<SchedulingRecommendation | null>(null)
    const [loading, setLoading] = useState(true)
    const [scheduling, setScheduling] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [selectedHour, setSelectedHour] = useState<number | null>(null)
    const [selectedDay, setSelectedDay] = useState<number | null>(null)
    const [manualOverride, setManualOverride] = useState(false)
    const [manualDate, setManualDate] = useState<string>('')
    const [manualTime, setManualTime] = useState<string>('09:00')

    // Fetch AI recommendation on mount
    useEffect(() => {
        fetchRecommendation()
    }, [businessId])

    const fetchRecommendation = async () => {
        setLoading(true)
        setError(null)

        try {
            const response = await fetch(
                `/api/scheduling/best-times?businessId=${businessId}`
            )
            const data: SchedulingResponse = await response.json()

            if (data.success && data.recommendation) {
                setRecommendation(data.recommendation)
                setSelectedHour(data.recommendation.bestHour)
                setSelectedDay(data.recommendation.bestDay)
            } else {
                setError(data.error || 'Failed to get recommendation')
            }
        } catch (err) {
            setError('Failed to connect to scheduling service')
        } finally {
            setLoading(false)
        }
    }

    const handleSchedule = async () => {
        setScheduling(true)
        setError(null)

        try {
            const body: Record<string, unknown> = { campaignId }

            if (manualOverride && manualDate) {
                // Use manual override
                const dateTime = new Date(`${manualDate}T${manualTime}`)
                body.useAI = false
                body.overrideTime = dateTime.toISOString()
            } else {
                // Use AI recommendation
                body.useAI = true
            }

            const response = await fetch('/api/scheduling/smart-schedule', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            })

            const data = await response.json()

            if (data.success) {
                onScheduled?.({
                    scheduledAt: data.scheduledAt,
                    formattedTime: data.formattedTime,
                })
            } else {
                setError(data.error || 'Failed to schedule campaign')
            }
        } catch (err) {
            setError('Failed to connect to scheduling service')
        } finally {
            setScheduling(false)
        }
    }

    const getConfidenceColor = (confidence: number): string => {
        if (confidence >= 0.7) return 'text-green-600 bg-green-100'
        if (confidence >= 0.4) return 'text-yellow-600 bg-yellow-100'
        return 'text-red-600 bg-red-100'
    }

    const getMaturityLabel = (maturity: string): string => {
        switch (maturity) {
            case 'mature': return 'Données fiables'
            case 'growing': return 'Données en apprentissage'
            case 'insufficient': return 'Données insuffisantes'
            default: return maturity
        }
    }

    const getDayName = (day: number): string => {
        const days = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']
        return days[day] || ''
    }

    const formatHour = (hour: number): string => {
        return `${hour.toString().padStart(2, '0')}h00`
    }

    // Get tomorrow's date for manual override minimum
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    const minDate = tomorrow.toISOString().split('T')[0]

    return (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Planifier l&apos;envoi
            </h3>

            {loading && (
                <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
                    <span className="ml-3 text-gray-600">Analyse des données...</span>
                </div>
            )}

            {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
                    <p className="text-red-700 text-sm">{error}</p>
                    <button
                        onClick={fetchRecommendation}
                        className="mt-2 text-red-600 underline text-sm"
                    >
                        Réessayer
                    </button>
                </div>
            )}

            {!loading && recommendation && (
                <>
                    {/* AI Recommendation Card */}
                    <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-4 mb-4 border border-green-200">
                        <div className="flex items-start justify-between">
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <span className="text-2xl"> intelligence</span>
                                    <span className="font-medium text-green-800">
                                        Meilleur moment suggéré
                                    </span>
                                </div>
                                <p className="text-2xl font-bold text-green-900">
                                    {getDayName(recommendation.bestDay)} {formatHour(recommendation.bestHour)}
                                </p>
                                <p className="text-sm text-green-700 mt-1">
                                    {recommendation.reason}
                                </p>
                            </div>
                            <div className={`px-3 py-1 rounded-full text-sm font-medium ${getConfidenceColor(recommendation.confidence)}`}>
                                {Math.round(recommendation.confidence * 100)}% confiance
                            </div>
                        </div>

                        {/* Data maturity indicator */}
                        <div className="mt-3 flex items-center gap-2">
                            <span className="text-xs text-gray-500">Maturité des données:</span>
                            <span className={`text-xs px-2 py-0.5 rounded ${
                                recommendation.dataMaturity === 'mature' ? 'bg-green-100 text-green-700' :
                                recommendation.dataMaturity === 'growing' ? 'bg-yellow-100 text-yellow-700' :
                                'bg-gray-100 text-gray-600'
                            }`}>
                                {getMaturityLabel(recommendation.dataMaturity)}
                            </span>
                        </div>
                    </div>

                    {/* Alternative times */}
                    {recommendation.alternativeTimes.length > 0 && (
                        <div className="mb-4">
                            <p className="text-sm text-gray-600 mb-2">Autres moments favorables:</p>
                            <div className="flex flex-wrap gap-2">
                                {recommendation.alternativeTimes.map((alt, index) => (
                                    <button
                                        key={index}
                                        onClick={() => {
                                            setSelectedHour(alt.hour)
                                            setSelectedDay(alt.day)
                                        }}
                                        className={`px-3 py-2 rounded-lg text-sm transition-colors ${
                                            selectedHour === alt.hour && selectedDay === alt.day
                                                ? 'bg-green-600 text-white'
                                                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                        }`}
                                    >
                                        {getDayName(alt.day)} {formatHour(alt.hour)}
                                        <span className="ml-2 text-xs opacity-75">
                                            ({Math.round(alt.score * 100)}%)
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Manual override toggle */}
                    <div className="border-t border-gray-200 pt-4 mb-4">
                        <label className="flex items-center gap-2 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={manualOverride}
                                onChange={(e) => setManualOverride(e.target.checked)}
                                className="w-4 h-4 text-green-600 rounded focus:ring-green-500"
                            />
                            <span className="text-sm text-gray-700">
                                Choisir manuellement la date et l&apos;heure
                            </span>
                        </label>

                        {manualOverride && (
                            <div className="mt-3 grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs text-gray-500 mb-1">Date</label>
                                    <input
                                        type="date"
                                        min={minDate}
                                        value={manualDate}
                                        onChange={(e) => setManualDate(e.target.value)}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs text-gray-500 mb-1">Heure</label>
                                    <input
                                        type="time"
                                        value={manualTime}
                                        onChange={(e) => setManualTime(e.target.value)}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Action buttons */}
                    <div className="flex gap-3">
                        <button
                            onClick={onCancel}
                            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                            Annuler
                        </button>
                        <button
                            onClick={handleSchedule}
                            disabled={scheduling || (manualOverride && !manualDate)}
                            className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                            {scheduling ? (
                                <>
                                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                                    Planification...
                                </>
                            ) : (
                                <>
                                    <span>Programmer</span>
                                    {!manualOverride && <span className="text-green-200">avec IA</span>}
                                </>
                            )}
                        </button>
                    </div>
                </>
            )}
        </div>
    )
}
