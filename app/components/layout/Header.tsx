'use client'

import Link from 'next/link'
import { useState } from 'react'

export default function Header() {
  const [open, setOpen] = useState(false)

  return (
    <header className="border-b border-gray-200 bg-white sticky top-0 z-50 backdrop-blur-md bg-opacity-95 shadow-sm" role="banner">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
        <Link href="/" className="flex items-center gap-3">
          <div className="text-3xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent">
            ✨ Visibiz AI
          </div>
        </Link>

        <nav className="hidden md:flex gap-8" role="navigation" aria-label="Main navigation">
          <a href="#features" className="text-gray-600 hover:text-blue-600 font-medium transition">
            Fonctionnalités
          </a>
          <a href="#pricing" className="text-gray-600 hover:text-blue-600 font-medium transition">
            Tarifs
          </a>
          <a href="#faq" className="text-gray-600 hover:text-blue-600 font-medium transition">
            FAQ
          </a>
        </nav>

        <div className="hidden md:flex gap-3">
          <Link href="/login" className="text-blue-600 px-4 py-2 font-semibold hover:bg-blue-50 rounded-lg transition">
            Connexion
          </Link>
          <Link href="/register" className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-4 py-2 rounded-lg font-semibold hover:shadow-lg transform hover:scale-105 transition-all duration-300">
            Démarrer
          </Link>
        </div>

        {/* Mobile: Hamburger */}
        <div className="md:hidden flex items-center">
          <button
            aria-label="Menu"
            aria-controls="mobile-menu"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="p-2 rounded-md text-gray-700 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={open ? 'M6 18L18 6M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'} />
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <div id="mobile-menu" className={`${open ? 'block' : 'hidden'} md:hidden border-t border-gray-100 bg-white`}>
        <div className="px-4 pt-4 pb-6 space-y-3" role="menu" aria-label="Mobile menu">
          <a href="#features" className="block text-gray-700 py-2 px-2 rounded hover:bg-gray-50">Fonctionnalités</a>
          <a href="#pricing" className="block text-gray-700 py-2 px-2 rounded hover:bg-gray-50">Tarifs</a>
          <a href="#faq" className="block text-gray-700 py-2 px-2 rounded hover:bg-gray-50">FAQ</a>
          <div className="pt-2 border-t border-gray-100" />
          <Link href="/login" className="block text-center text-blue-600 py-3 px-2 rounded hover:bg-gray-50 font-semibold">Connexion</Link>
          <Link href="/register" className="block mt-2 text-center bg-gradient-to-r from-blue-600 to-purple-600 text-white py-3 px-2 rounded font-semibold">Démarrer</Link>
        </div>
      </div>
    </header>
  )
}
