'use client'

export default function Footer() {
  return (
    <footer className="bg-gradient-to-br from-gray-900 via-gray-800 to-black text-gray-200 py-16 border-t border-gray-700">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Main Footer Content */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-12">
          <div className="space-y-4">
            <div className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
              ✨ Visibiz AI
            </div>
            <p className="text-sm text-gray-500 leading-relaxed">
              La plateforme IA pour vendre plus sur les réseaux sociaux. Transformez votre commerce social.
            </p>
            <div className="flex gap-4 pt-2">
              <a href="#" aria-label="Application mobile" className="text-gray-300 hover:text-blue-400 transition-colors duration-300 text-lg">📱</a>
              <a href="#" aria-label="Site web" className="text-gray-300 hover:text-purple-400 transition-colors duration-300 text-lg">🌐</a>
              <a href="#" aria-label="Support chat" className="text-gray-300 hover:text-pink-400 transition-colors duration-300 text-lg">💬</a>
            </div>
          </div>
          
          <div>
            <h4 className="text-white font-bold mb-6 text-lg">Produit</h4>
            <ul className="space-y-3">
              <li><a href="#" className="text-gray-500 hover:text-white transition-all duration-300 text-sm group inline-flex items-center gap-2">
                <span className="group-hover:translate-x-1 transition-transform">→</span> Fonctionnalités
              </a></li>
              <li><a href="#pricing" className="text-gray-500 hover:text-white transition-all duration-300 text-sm group inline-flex items-center gap-2">
                <span className="group-hover:translate-x-1 transition-transform">→</span> Pricing
              </a></li>
              <li><a href="#" className="text-gray-500 hover:text-white transition-all duration-300 text-sm group inline-flex items-center gap-2">
                <span className="group-hover:translate-x-1 transition-transform">→</span> Status
              </a></li>
            </ul>
          </div>
          
          <div>
            <h4 className="text-white font-bold mb-6 text-lg">Entreprise</h4>
            <ul className="space-y-3">
              <li><a href="#" className="text-gray-500 hover:text-white transition-all duration-300 text-sm group inline-flex items-center gap-2">
                <span className="group-hover:translate-x-1 transition-transform">→</span> À propos
              </a></li>
              <li><a href="#" className="text-gray-500 hover:text-white transition-all duration-300 text-sm group inline-flex items-center gap-2">
                <span className="group-hover:translate-x-1 transition-transform">→</span> Blog
              </a></li>
              <li><a href="#" className="text-gray-500 hover:text-white transition-all duration-300 text-sm group inline-flex items-center gap-2">
                <span className="group-hover:translate-x-1 transition-transform">→</span> Contact
              </a></li>
            </ul>
          </div>
          
          <div>
            <h4 className="text-white font-bold mb-6 text-lg">Ressources</h4>
            <ul className="space-y-3">
              <li><a href="#" className="text-gray-500 hover:text-white transition-all duration-300 text-sm group inline-flex items-center gap-2">
                <span className="group-hover:translate-x-1 transition-transform">→</span> Documentation
              </a></li>
              <li><a href="#faq" className="text-gray-500 hover:text-white transition-all duration-300 text-sm group inline-flex items-center gap-2">
                <span className="group-hover:translate-x-1 transition-transform">→</span> FAQ
              </a></li>
              <li><a href="#" className="text-gray-500 hover:text-white transition-all duration-300 text-sm group inline-flex items-center gap-2">
                <span className="group-hover:translate-x-1 transition-transform">→</span> Support
              </a></li>
            </ul>
          </div>
        </div>
        
        {/* Divider */}
        <div className="border-t border-gray-700 pt-8 mb-8"></div>
        
        {/* Bottom Footer */}
        <div className="flex flex-col md:flex-row justify-between items-center">
          <div className="text-sm text-gray-600 mb-4 md:mb-0">
            © 2026 Visibiz AI. Tous droits réservés. 🇹🇬 Fait à Lomé, Togo.
          </div>
          <div className="flex gap-8 text-sm">
            <a href="#" className="text-gray-300 hover:text-white transition-all duration-300 group">
              Confidentialité
              <span className="block h-0.5 w-0 group-hover:w-full bg-gradient-to-r from-blue-400 to-purple-400 transition-all duration-300"></span>
            </a>
            <a href="#" className="text-gray-300 hover:text-white transition-all duration-300 group">
              Conditions
              <span className="block h-0.5 w-0 group-hover:w-full bg-gradient-to-r from-blue-400 to-purple-400 transition-all duration-300"></span>
            </a>
            <a href="#" className="text-gray-300 hover:text-white transition-all duration-300 group">
              Cookies
              <span className="block h-0.5 w-0 group-hover:w-full bg-gradient-to-r from-blue-400 to-purple-400 transition-all duration-300"></span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
