import Link from 'next/link'
import type { OnboardingAction, OnboardingNextStep } from '@/types/onboarding'

interface QuickAction {
    href: string
    label: string
    bgColor: string
    textColor: string
    icon: JSX.Element
}

interface QuickActionsProps {
    onboardingNextStep?: OnboardingNextStep | null
}

function getActionIcon() {
    return (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
    )
}

function getPriorityAction(nextStep: OnboardingNextStep): QuickAction | null {
    const actionMap: Record<Exclude<OnboardingAction, 'ready'>, Omit<QuickAction, 'href' | 'icon'>> = {
        create_business: {
            label: 'Creer une entreprise',
            bgColor: 'bg-amber-100',
            textColor: 'text-amber-700',
        },
        connect_whatsapp: {
            label: 'Connecter WhatsApp',
            bgColor: 'bg-emerald-100',
            textColor: 'text-emerald-700',
        },
        add_contacts: {
            label: 'Ajouter des contacts',
            bgColor: 'bg-purple-100',
            textColor: 'text-purple-700',
        },
        create_template: {
            label: 'Creer un template',
            bgColor: 'bg-blue-100',
            textColor: 'text-blue-700',
        },
    }

    if (nextStep.action === 'ready') return null

    const config = actionMap[nextStep.action]
    if (!config) return null

    return {
        href: nextStep.route,
        label: config.label,
        bgColor: config.bgColor,
        textColor: config.textColor,
        icon: getActionIcon(),
    }
}

export default function QuickActions({ onboardingNextStep = null }: QuickActionsProps) {
    const defaultActions: QuickAction[] = [
        {
            href: '/dashboard/contacts',
            label: 'Nouveau contact',
            bgColor: 'bg-purple-100',
            textColor: 'text-purple-600',
            icon: (
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                </svg>
            ),
        },
        {
            href: '/dashboard/messages',
            label: 'Messages',
            bgColor: 'bg-green-100',
            textColor: 'text-green-600',
            icon: (
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
            ),
        },
        {
            href: '/dashboard/analytics',
            label: 'Analyses',
            bgColor: 'bg-blue-100',
            textColor: 'text-blue-600',
            icon: (
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
            ),
        },
        {
            href: '/dashboard/profile',
            label: 'Parametres',
            bgColor: 'bg-gray-100',
            textColor: 'text-gray-600',
            icon: (
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
            ),
        },
    ]

    const priorityAction = onboardingNextStep ? getPriorityAction(onboardingNextStep) : null
    const actions = priorityAction ? [priorityAction] : defaultActions
    const title = priorityAction ? 'Action prioritaire' : 'Actions rapides'
    const containerStyle = priorityAction
        ? 'rounded-2xl border-2 border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 p-8'
        : 'rounded-2xl border-2 border-blue-200 bg-gradient-to-r from-blue-50 to-purple-50 p-8'

    return (
        <div className={containerStyle}>
            <h3 className="mb-6 text-xl font-bold text-blue-900">{title}</h3>
            <div className={`grid grid-cols-1 gap-4 ${priorityAction ? 'md:grid-cols-1' : 'md:grid-cols-4'}`}>
                {actions.map((action) => (
                    <Link
                        key={action.href}
                        href={action.href}
                        className="flex items-center gap-3 rounded-xl bg-white p-4 shadow-sm transition-all hover:shadow-md"
                    >
                        <span className={`rounded-full ${action.bgColor} p-2 ${action.textColor}`}>
                            {action.icon}
                        </span>
                        <span className="font-medium text-gray-900">{action.label}</span>
                    </Link>
                ))}
            </div>
        </div>
    )
}
