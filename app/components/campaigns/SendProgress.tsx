'use client'

/**
 * Send Progress Component
 * 
 * Real-time progress display for bulk campaign sending
 * Uses polling for live updates
 */

import { useState, useEffect, useCallback } from 'react'
import { JobProgress, JobProgressResponse } from '@/types/scheduling'

interface SendProgressProps {
    jobId: string
    campaignId: string
    onComplete?: (result: { sent: number; failed: number }) => void
    onCancel?: () => void
}

export default function SendProgress({
    jobId,
    campaignId,
    onComplete,
    onCancel,
}: SendProgressProps) {
    const [progress, setProgress] = useState<JobProgress | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [retrying, setRetrying] = useState(false)

    // Poll for progress updates
    const fetchProgress = useCallback(async () => {
        try {
            const response = await fetch(
                `/api/campaigns/${campaignId}/bulk-send?jobId=${jobId}`
            )
            const data: JobProgressResponse = await response.json()

            if (data.success && data.progress) {
                setProgress(data.progress)
                setError(null)
            } else {
                setError(data.error || 'Failed to get progress')
            }
        } catch (err) {
            setError('Failed to connect to server')
        } finally {
            setLoading(false)
        }
    }, [jobId, campaignId])

    // Initial fetch and polling
    useEffect(() => {
        fetchProgress()

        // Poll every 2 seconds while processing
        const interval = setInterval(() => {
            if (progress?.status === 'processing' || progress?.status === 'pending') {
                fetchProgress()
            }
        }, 2000)

        return () => clearInterval(interval)
    }, [fetchProgress, progress?.status])

    const handleCancel = async () => {
        try {
            const response = await fetch(
                `/api/campaigns/${campaignId}/bulk-send?jobId=${jobId}`,
                { method: 'DELETE' }
            )
            const data = await response.json()

            if (data.success) {
                onCancel?.()
            } else {
                setError(data.error || 'Failed to cancel')
            }
        } catch (err) {
            setError('Failed to cancel job')
        }
    }

    const handleRetry = async () => {
        setRetrying(true)
        try {
            const response = await fetch(
                `/api/campaigns/${campaignId}/bulk-send?jobId=${jobId}`,
                { method: 'PATCH' }
            )
            const data = await response.json()

            if (data.success) {
                setError(null)
                await fetchProgress()
            } else {
                setError(data.error || 'Failed to retry failed messages')
            }
        } catch (err) {
            setError('Failed to retry failed messages')
        } finally {
            setRetrying(false)
        }
    }

    const getProgressPercentage = (): number => {
        if (!progress || progress.total === 0) return 0
        // "sent" already includes delivered/read updates over time.
        const processed = progress.sent + progress.failed
        return Math.round((processed / progress.total) * 100)
    }

    const getStatusLabel = (status: string): string => {
        switch (status) {
            case 'pending': return 'En attente...'
            case 'processing': return 'Envoi en cours...'
            case 'completed': return 'Terminé!'
            case 'failed': return 'Échec'
            case 'cancelled': return 'Annulé'
            default: return status
        }
    }

    const getStatusColor = (status: string): string => {
        switch (status) {
            case 'pending': return 'text-yellow-600'
            case 'processing': return 'text-blue-600'
            case 'completed': return 'text-green-600'
            case 'failed': return 'text-red-600'
            case 'cancelled': return 'text-gray-600'
            default: return 'text-gray-600'
        }
    }

    if (loading && !progress) {
        return (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
                </div>
            </div>
        )
    }

    if (error && !progress) {
        return (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <p className="text-red-700">{error}</p>
                </div>
            </div>
        )
    }

    if (!progress) return null

    const percentage = getProgressPercentage()
    const isProcessing = progress.status === 'processing' || progress.status === 'pending'
    const isCompleted = progress.status === 'completed'

    return (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            {error && (
                <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
                    <p className="text-sm text-amber-800">{error}</p>
                </div>
            )}

            {/* Header */}
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                    {getStatusLabel(progress.status)}
                </h3>
                <span className={`text-sm font-medium ${getStatusColor(progress.status)}`}>
                    {percentage}%
                </span>
            </div>

            {/* Progress bar */}
            <div className="mb-4">
                <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
                    <div
                        className={`h-full transition-all duration-500 ${
                            isCompleted ? 'bg-green-500' :
                            progress.status === 'failed' ? 'bg-red-500' :
                            'bg-blue-500'
                        }`}
                        style={{ width: `${percentage}%` }}
                    />
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 gap-4 mb-4 sm:grid-cols-4">
                <div className="text-center">
                    <p className="text-2xl font-bold text-gray-900">{progress.total}</p>
                    <p className="text-xs text-gray-500">Total</p>
                </div>
                <div className="text-center">
                    <p className="text-2xl font-bold text-blue-600">{progress.sent}</p>
                    <p className="text-xs text-gray-500">Envoyés</p>
                </div>
                <div className="text-center">
                    <p className="text-2xl font-bold text-green-600">{progress.delivered}</p>
                    <p className="text-xs text-gray-500">Délivrés</p>
                </div>
                <div className="text-center">
                    <p className="text-2xl font-bold text-red-600">{progress.failed}</p>
                    <p className="text-xs text-gray-500">Échoués</p>
                </div>
            </div>

            {/* Time info */}
            {progress.startedAt && (
                <div className="text-sm text-gray-500 mb-4">
                    <p>Commencé à: {new Date(progress.startedAt).toLocaleTimeString('fr-FR')}</p>
                    {progress.completedAt && (
                        <p>Terminé à: {new Date(progress.completedAt).toLocaleTimeString('fr-FR')}</p>
                    )}
                </div>
            )}

            {/* Errors list */}
            {progress.errors && progress.errors.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4 max-h-32 overflow-y-auto">
                    <p className="text-sm font-medium text-red-700 mb-2">
                        Erreurs ({progress.errors.length}):
                    </p>
                    <ul className="text-xs text-red-600 space-y-1">
                        {progress.errors.slice(-5).map((err, i) => (
                            <li key={i}>
                                {err.error}
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {/* Actions */}
            <div className="flex flex-col gap-3 sm:flex-row">
                {isProcessing && (
                    <button
                        onClick={handleCancel}
                        className="flex-1 px-4 py-2 border border-red-300 text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                    >
                        Annuler l&apos;envoi
                    </button>
                )}
                
                {isCompleted && progress.failed > 0 && (
                    <button
                        onClick={handleRetry}
                        disabled={retrying}
                        className="flex-1 px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors disabled:opacity-50"
                    >
                        {retrying
                            ? 'Relance en cours...'
                            : `Réessayer les échoués (${progress.failed})`}
                    </button>
                )}

                {isCompleted && (
                    <button
                        onClick={() => onComplete?.({ sent: progress.sent, failed: progress.failed })}
                        className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                    >
                        Fermer
                    </button>
                )}
            </div>
        </div>
    )
}
