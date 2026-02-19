'use client'

import Link from 'next/link'
import OptimizedImage from '@/components/ui/OptimizedImage'

export default function HeroSection() {
    return (
        <section className="relative overflow-hidden bg-gradient-to-br from-blue-600 via-purple-600 to-pink-600 text-white py-24 md:py-32">
            <div className="absolute inset-0 opacity-10">
                <div className="absolute top-20 left-10 w-72 h-72 bg-blue-400 rounded-full mix-blend-multiply filter blur-3xl animate-blob"></div>
                <div className="absolute top-40 right-10 w-72 h-72 bg-purple-400 rounded-full mix-blend-multiply filter blur-3xl animate-blob animation-delay-2000"></div>
                <div className="absolute -bottom-8 left-20 w-72 h-72 bg-pink-400 rounded-full mix-blend-multiply filter blur-3xl animate-blob animation-delay-4000"></div>
            </div>

            <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
                    <div className="space-y-6 animate-fadeInUp">
                        <h1 className="text-5xl md:text-7xl font-bold mb-6 leading-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-blue-100 to-white">
                            Vendez Plus sur WhatsApp, Facebook &amp; TikTok
                        </h1>
                        <p className="text-lg md:text-xl text-blue-100 leading-relaxed">
                            La plateforme IA spécialisée pour **gérer vos clients, vendre plus et automatiser** votre commerce social. Conçue pour les PME et boutiques togolaises.
                        </p>
                        <div className="flex gap-4 flex-wrap pt-4">
                            <Link href="/register" className="group bg-white text-blue-600 px-8 py-4 rounded-xl font-bold hover:bg-blue-50 transition-all duration-300 transform hover:scale-105 inline-block shadow-lg">
                                🚀 Accès Gratuit
                            </Link>
                            <a href="#features" className="group border-2 border-white text-white px-8 py-4 rounded-xl font-bold hover:bg-white hover:text-blue-600 transition-all duration-300 transform hover:scale-105 inline-block">
                                ▶ Voir Démo
                            </a>
                        </div>
                    </div>
                    <div className="relative animate-fadeInRight">
                        <div className="absolute -inset-1 bg-gradient-to-r from-blue-200 via-purple-200 to-pink-200 rounded-2xl blur opacity-40"></div>
                        <div className="relative rounded-2xl h-72 md:h-96 flex items-center justify-center shadow-2xl overflow-hidden">
                            <OptimizedImage src="/images/optimized/placeholder.svg" alt="Aperçu du dashboard" width={800} height={480} />
                        </div>
                    </div>
                </div>
            </div>
        </section>
    )
}
