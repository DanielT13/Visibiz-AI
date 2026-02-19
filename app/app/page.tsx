import WaitlistForm from '@/components/forms/WaitlistForm'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import HeroSection from '@/components/landing/HeroSection'
import FeaturesSection from '@/components/landing/FeaturesSection'
import PricingSection from '@/components/landing/PricingSection'
import FAQSection from '@/components/landing/FAQSection'

export default function Home() {
  return (
    <main id="main" className="min-h-screen bg-white">
      <Header />
      <HeroSection />
      <FeaturesSection />
      <PricingSection />

      {/* Waitlist Section */}
      <section className="py-20 bg-gradient-to-r from-blue-600 to-purple-600 text-white">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-4xl font-bold text-center mb-4">Rejoignez les 100 premiers</h2>
          <p className="text-center text-blue-100 text-xl mb-12">
            Accès gratuit 3 mois pour les beta testers. Support prioritaire. Votre avis directement sur le produit.
          </p>
          <WaitlistForm />
        </div>
      </section>

      <FAQSection />
      <Footer />
    </main>
  )
}
