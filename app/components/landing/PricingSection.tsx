import Link from 'next/link'

interface PlanFeature {
    label: string
    included: boolean
}

interface PricingPlan {
    name: string
    subtitle: string
    price: string
    unit: string
    features: PlanFeature[]
    popular?: boolean
    cta: string
    delay: string
}

const plans: PricingPlan[] = [
    {
        name: 'Plan Gratuit',
        subtitle: 'Parfait pour commencer',
        price: '0',
        unit: 'FCFA/mois',
        features: [
            { label: '50 contacts', included: true },
            { label: 'WhatsApp intégré', included: true },
            { label: 'CRM basique', included: true },
            { label: 'Analytics avancées', included: false },
            { label: 'AI lead scoring', included: false },
        ],
        cta: 'Commencer Gratuitement',
        delay: '0.1s',
    },
    {
        name: 'Plan PME',
        subtitle: 'Meilleur pour les petits commerces',
        price: '10,000',
        unit: 'FCFA/mois',
        features: [
            { label: '200 contacts', included: true },
            { label: 'Tous les réseaux', included: true },
            { label: 'CRM complet', included: true },
            { label: 'Analytics basiques', included: true },
            { label: 'AI avancée', included: false },
        ],
        popular: true,
        cta: 'Essayer Gratuitement',
        delay: '0.2s',
    },
    {
        name: 'Plan Commerce',
        subtitle: 'Pour les entrepreneurs sérieux',
        price: '25,000',
        unit: 'FCFA/mois',
        features: [
            { label: 'Contacts illimités', included: true },
            { label: 'Tous les réseaux + TikTok', included: true },
            { label: 'CRM + Automations', included: true },
            { label: 'Analytics complètes', included: true },
            { label: 'AI scoring & recommandations', included: true },
        ],
        cta: 'Essayer Gratuitement',
        delay: '0.3s',
    },
]

export default function PricingSection() {
    return (
        <section className="py-20" id="pricing">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <h2 className="text-4xl font-bold text-center mb-4">Plans Transparents &amp; Abordables</h2>
                <p className="text-center text-gray-600 text-xl mb-16">Commencez gratuitement. Payez seulement si vous grandissez. Aucune carte bancaire requise.</p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
                    {plans.map((plan, index) => (
                        <div
                            key={index}
                            className={`group relative rounded-2xl p-8 transition-all duration-300 animate-fadeInUp ${plan.popular
                                    ? 'bg-gradient-to-br from-blue-600 to-purple-600 text-white shadow-2xl border-0 transform md:scale-105 z-10'
                                    : 'bg-white shadow-lg border border-gray-100 hover:shadow-xl'
                                }`}
                            style={{ animationDelay: plan.delay }}
                        >
                            {plan.popular && (
                                <div className="absolute -top-5 left-1/2 transform -translate-x-1/2 bg-gradient-to-r from-yellow-400 to-orange-400 text-gray-900 px-6 py-2 rounded-full text-sm font-bold shadow-lg">
                                    ⭐ PLUS POPULAIRE
                                </div>
                            )}

                            {!plan.popular && index === 0 && (
                                <div className="absolute top-0 left-0 w-1 h-12 bg-gradient-to-b from-gray-300 to-transparent rounded-r-lg"></div>
                            )}
                            {!plan.popular && index === 2 && (
                                <div className="absolute top-0 right-0 w-1 h-12 bg-gradient-to-b from-purple-300 to-transparent rounded-l-lg"></div>
                            )}

                            <h3 className={`text-2xl font-bold mb-2 ${!plan.popular ? 'text-gray-900' : ''}`}>{plan.name}</h3>
                            <p className={`text-sm mb-${plan.popular ? '8' : '6'} ${plan.popular ? 'text-blue-100' : 'text-gray-600'}`}>{plan.subtitle}</p>
                            <p className={`${plan.popular ? 'text-6xl' : 'text-5xl'} font-bold mb-1 ${!plan.popular && index === 2
                                    ? 'bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent'
                                    : !plan.popular
                                        ? 'bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent'
                                        : ''
                                }`}>{plan.price}</p>
                            <p className={`mb-${plan.popular ? '10' : '8'} font-medium ${plan.popular ? 'text-blue-200' : 'text-gray-500'}`}>{plan.unit}</p>

                            <ul className="space-y-4 mb-10">
                                {plan.features.map((feature, fIndex) => (
                                    <li key={fIndex} className="flex items-start gap-3">
                                        <span className={`font-bold text-lg flex-shrink-0 mt-0.5 ${feature.included
                                                ? plan.popular ? '' : 'text-green-500'
                                                : plan.popular ? 'text-blue-300' : 'text-gray-300'
                                            }`}>
                                            {feature.included ? '✓' : '✗'}
                                        </span>
                                        <span className={`font-medium ${feature.included
                                                ? plan.popular ? '' : 'text-gray-700'
                                                : plan.popular ? 'text-blue-200' : 'text-gray-500'
                                            }`}>
                                            {feature.label}
                                        </span>
                                    </li>
                                ))}
                            </ul>

                            {plan.popular ? (
                                <>
                                    <Link href="/register" className="w-full bg-white text-blue-600 py-3 rounded-lg font-bold hover:bg-blue-50 transition-all duration-300 inline-block text-center group/btn shadow-lg transform hover:scale-105">
                                        <span className="group-hover/btn:translate-y-[-2px] inline-block transition-transform">{plan.cta}</span>
                                    </Link>
                                    <p className="text-center text-blue-100 text-xs mt-4">7 jours d&apos;essai gratuit. Aucune carte requise.</p>
                                </>
                            ) : index === 0 ? (
                                <Link href="/register" className="w-full border-2 border-blue-600 text-blue-600 py-3 rounded-lg font-bold hover:bg-blue-50 transition-all duration-300 inline-block text-center group/btn transform hover:scale-105">
                                    <span className="group-hover/btn:translate-y-[-2px] inline-block transition-transform">{plan.cta}</span>
                                </Link>
                            ) : (
                                <button className="w-full bg-gradient-to-r from-blue-600 to-purple-600 text-white py-3 rounded-lg font-bold hover:shadow-lg transition-all duration-300 transform hover:scale-105 group/btn">
                                    <span className="group-hover/btn:translate-y-[-2px] inline-block transition-transform">{plan.cta}</span>
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </section>
    )
}
