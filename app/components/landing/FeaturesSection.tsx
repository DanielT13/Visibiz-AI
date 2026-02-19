export default function FeaturesSection() {
    const features = [
        { icon: '💬', title: 'Gérez tous les messages', description: 'WhatsApp, Facebook Messenger et TikTok dans une seule interface. Répondez plus vite que la concurrence.' },
        { icon: '🤖', title: 'Intelligence Artificielle', description: 'Identifiez automatiquement vos clients chauds, les prospects sérieux et les tendances de vente.' },
        { icon: '📊', title: 'Analysez & Optimisez', description: 'Mesurez vos performances, découvrez les meilleurs horaires de publication et les contenus qui vendent.' },
        { icon: '💳', title: 'Paiement Simple', description: 'Payez facilement avec T-Money ou Flooz directement. Pas de carte crédit nécessaire. Basé à Lomé.' },
        { icon: '👥', title: 'CRM Puissant', description: 'Gardez un historique complet de chaque client. Qui a acheté quoi? Quand rappeler?' },
        { icon: '⚡', title: 'Rapide & Fiable', description: "Aucune installation. Fonctionne sur 3G. Support 24/7 en français. Gratuit le premier mois." },
    ]

    return (
        <section className="py-24 bg-gradient-to-b from-white to-gray-50" id="features">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center mb-20">
                    <h2 className="text-4xl md:text-5xl font-bold mb-6 bg-clip-text text-transparent bg-gradient-to-r from-gray-900 to-gray-600">Pourquoi Visibiz AI?</h2>
                    <p className="text-xl text-gray-600 max-w-2xl mx-auto">Conçu spécifiquement pour les PME et boutiques togolaises qui vendent sur les réseaux sociaux</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {features.map((feature, index) => (
                        <div key={index} className="group bg-white p-8 rounded-2xl shadow-md hover:shadow-2xl hover:scale-105 transition-all duration-300 border border-gray-100">
                            <div className="text-5xl mb-4 transform group-hover:scale-110 transition-transform duration-300">{feature.icon}</div>
                            <h3 className="text-xl font-bold mb-3 text-gray-900">{feature.title}</h3>
                            <p className="text-gray-600 leading-relaxed">{feature.description}</p>
                            <div className="mt-4 h-1 w-0 bg-gradient-to-r from-blue-600 to-purple-600 group-hover:w-full transition-all duration-300"></div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    )
}
