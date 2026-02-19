import { DashboardStats } from '@/types/analytics'

interface StatsCardsProps {
    businessCount: number
    stats: DashboardStats
}

export default function StatsCards({ businessCount, stats }: StatsCardsProps) {
    return (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-md transition-all duration-300 hover:shadow-lg">
                <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-600">Entreprises</p>
                    <span className="rounded-full bg-blue-100 p-2 text-blue-600">
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                        </svg>
                    </span>
                </div>
                <p className="mt-3 text-4xl font-bold text-blue-600">{businessCount}</p>
                <p className="mt-1 text-sm text-gray-500">Actives</p>
            </div>

            <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-md transition-all duration-300 hover:shadow-lg">
                <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-600">Contacts</p>
                    <span className="rounded-full bg-purple-100 p-2 text-purple-600">
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                    </span>
                </div>
                <p className="mt-3 text-4xl font-bold text-purple-600">{stats.totalContacts}</p>
                <p className="mt-1 text-sm text-gray-500">
                    {stats.contactsToday > 0 && `+${stats.contactsToday} aujourd'hui`}
                </p>
            </div>

            <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-md transition-all duration-300 hover:shadow-lg">
                <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-600">Messages</p>
                    <span className="rounded-full bg-green-100 p-2 text-green-600">
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                    </span>
                </div>
                <p className="mt-3 text-4xl font-bold text-green-600">{stats.totalMessages}</p>
                <p className="mt-1 text-sm text-gray-500">
                    {stats.messagesToday > 0 && `${stats.messagesToday} aujourd'hui`}
                </p>
            </div>

            <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-md transition-all duration-300 hover:shadow-lg">
                <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-600">Non lus</p>
                    <span className="rounded-full bg-red-100 p-2 text-red-600">
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                    </span>
                </div>
                <p className="mt-3 text-4xl font-bold text-red-600">{stats.unreadMessages}</p>
                <p className="mt-1 text-sm text-gray-500">
                    {stats.activeConversations > 0 && `${stats.activeConversations} conversations actives`}
                </p>
            </div>
        </div>
    )
}
