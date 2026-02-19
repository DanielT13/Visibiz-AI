import { SegmentStats } from '@/types/analytics'

interface SegmentChartProps {
    segmentStats: SegmentStats[]
    totalContacts: number
}

export default function SegmentChart({ segmentStats, totalContacts }: SegmentChartProps) {
    return (
        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-md">
            <h3 className="mb-4 text-lg font-semibold text-gray-900">Segments de contacts</h3>

            {segmentStats.length > 0 ? (
                <div className="space-y-4">
                    <div className="flex h-8 w-full overflow-hidden rounded-full bg-gray-100">
                        {segmentStats.map((segment, index) => {
                            const percentage = (segment.count / totalContacts) * 100
                            return (
                                <div
                                    key={index}
                                    className={`${segment.color} transition-all hover:opacity-80`}
                                    style={{ width: `${percentage}%` }}
                                    title={`${segment.label}: ${segment.count} (${percentage.toFixed(1)}%)`}
                                />
                            )
                        })}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        {segmentStats.map((segment, index) => (
                            <div key={index} className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <div className={`h-3 w-3 rounded ${segment.color}`}></div>
                                    <span className="text-sm text-gray-600">{segment.label}</span>
                                </div>
                                <span className="text-sm font-medium text-gray-900">{segment.count}</span>
                            </div>
                        ))}
                    </div>
                </div>
            ) : (
                <div className="flex h-40 items-center justify-center text-gray-500">
                    Aucun contact enregistre
                </div>
            )}
        </div>
    )
}
