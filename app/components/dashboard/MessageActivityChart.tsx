import { MessageStats } from '@/types/analytics'

interface MessageActivityChartProps {
    messageStats: MessageStats[]
}

export default function MessageActivityChart({ messageStats }: MessageActivityChartProps) {
    const maxMessages = Math.max(...messageStats.map(m => m.inbound + m.outbound), 1)

    return (
        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-md">
            <h3 className="mb-4 text-lg font-semibold text-gray-900">Activite des messages (7 jours)</h3>

            {messageStats.length > 0 ? (
                <div className="space-y-3">
                    <div className="flex items-end justify-between gap-2 h-40">
                        {messageStats.map((day, index) => (
                            <div key={index} className="flex flex-1 flex-col items-center gap-1">
                                <div className="flex w-full flex-col items-center gap-0.5">
                                    <div
                                        className="w-full max-w-[20px] rounded-t bg-blue-500 transition-all"
                                        style={{
                                            height: `${(day.outbound / maxMessages) * 60}px`,
                                            minHeight: day.outbound > 0 ? '4px' : '0px'
                                        }}
                                        title={`Envoyés: ${day.outbound}`}
                                    />
                                    <div
                                        className="w-full max-w-[20px] rounded-t bg-green-500 transition-all"
                                        style={{
                                            height: `${(day.inbound / maxMessages) * 60}px`,
                                            minHeight: day.inbound > 0 ? '4px' : '0px'
                                        }}
                                        title={`Reçus: ${day.inbound}`}
                                    />
                                </div>
                                <span className="text-xs text-gray-500">{day.date}</span>
                            </div>
                        ))}
                    </div>

                    <div className="flex justify-center gap-6 pt-2">
                        <div className="flex items-center gap-2">
                            <div className="h-3 w-3 rounded bg-green-500"></div>
                            <span className="text-sm text-gray-600">Recus</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="h-3 w-3 rounded bg-blue-500"></div>
                            <span className="text-sm text-gray-600">Envoyes</span>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="flex h-40 items-center justify-center text-gray-500">
                    Aucune donnee de message
                </div>
            )}
        </div>
    )
}
