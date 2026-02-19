'use client'

import { useState } from 'react'

const faqItems = [
    {
        question: "Est-ce que c'ai besoin d'une carte de crédit?",
        answer: "Non! Vous pouvez payer avec T-Money ou Flooz directement. Pas de carte crédit nécessaire. Aucune donnée bancaire stockée sur nos serveurs.",
    },
    {
        question: 'Est-ce compatible avec mon téléphone?',
        answer: "Oui, Visibiz AI fonctionne sur tous les navigateurs modernes (Chrome, Safari, Firefox). Fonctionne sur 3G et 4G. Pas d'installation nécessaire.",
    },
    {
        question: 'Puis-je connecter plusieurs comptes WhatsApp/Facebook?',
        answer: 'Oui, vous pouvez gérer plusieurs pages Facebook, numéros WhatsApp et comptes TikTok dans un même tableau de bord. Parfait si vous avez plusieurs boutiques.',
    },
    {
        question: "Que se passe-t-il si j'annule mon abonnement?",
        answer: 'Vous pouvez annuler à tout moment, sans frais de résiliation. Vous passez automatiquement au plan gratuit avec limitation à 50 contacts.',
    },
    {
        question: 'Mes données sont-elles sécurisées?',
        answer: "Oui, vos données sont chiffrées et stockées sur des serveurs sécurisés. Nous avons des sauvegardes automatiques. Aucune donnée n'est vendue à des tiers.",
    },
    {
        question: "Y a-t-il une période d'essai gratuite?",
        answer: 'Oui! 3 mois gratuit pour les 100 premiers beta testers (qui rejoignent la waitlist). Après, 3 jours gratuits pour tous les nouveaux utilisateurs.',
    },
]

function FAQItem({ question, answer }: { question: string; answer: string }) {
    const [open, setOpen] = useState(false)

    return (
        <div className="bg-white rounded-lg border border-gray-200">
            <button
                onClick={() => setOpen(!open)}
                className="w-full p-6 text-left flex justify-between items-center hover:bg-gray-50 transition"
            >
                <span className="text-lg font-bold text-gray-900">{question}</span>
                <span className="text-2xl text-blue-600">{open ? '−' : '+'}</span>
            </button>

            {open && (
                <div className="px-6 pb-6 border-t border-gray-200 text-gray-600">
                    {answer}
                </div>
            )}
        </div>
    )
}

export default function FAQSection() {
    return (
        <section className="py-20 bg-gray-50" id="faq">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
                <h2 className="text-4xl font-bold text-center mb-16">Questions Fréquentes</h2>

                <div className="space-y-6">
                    {faqItems.map((faq, index) => (
                        <FAQItem key={index} question={faq.question} answer={faq.answer} />
                    ))}
                </div>
            </div>
        </section>
    )
}
