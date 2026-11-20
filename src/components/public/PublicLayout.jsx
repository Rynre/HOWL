import React from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Image } from '@/components/ui/image';
import { LogIn, Facebook, Twitter, Phone, Mail, Globe } from 'lucide-react';

const LOGO_URL = 'https://media.base44.com/images/public/6a8485a9b202a97da1d71f16/2e4185f9b_CompanyLogo.png';

export default function PublicLayout() {
  const { pathname } = useLocation();
  const nav = (to, label) => (
    <Link
      to={to}
      className={`text-sm font-medium transition-colors ${pathname === to ? 'text-[#0d6fa8]' : 'text-slate-700 hover:text-[#1a305a]'}`}
    >
      {label}
    </Link>
  );

  return (
    <div className="min-h-screen bg-white text-neutral-900 font-body flex flex-col">
      <header className="font-inter sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/public" className="flex items-center gap-2.5">
            <Image src={LOGO_URL} alt="Heart of the Wolf logo" fittingType="fit" className="h-10 w-10" />
            <div className="leading-tight">
              <p className="font-montserrat font-bold text-sm text-[#0d2a45]">Heart of the Wolf</p>
              <p className="text-[10px] tracking-[0.15em] text-slate-500 uppercase">Lifesaving & Preparedness LLC</p>
            </div>
          </Link>
          <nav className="hidden md:flex items-center gap-6">
            {nav('/public', 'Home')}
            {nav('/public/about', 'About Us')}
            {nav('/public/classes', 'Classes')}
            {nav('/public/booking', 'Certification Inquiry')}
          </nav>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium px-3.5 py-2 rounded-lg border border-slate-300 hover:border-[#1a305a] hover:text-[#1a305a] transition-colors"
          >
            <LogIn className="w-4 h-4" /> <span className="hidden sm:inline">Staff Login</span>
          </Link>
        </div>
      </header>

      <main className="flex-1"><Outlet /></main>

      {/* Footer contact strip */}
      <footer className="font-inter bg-[#0d2a45] text-slate-200">
        <div className="max-w-6xl mx-auto px-4 py-10 grid md:grid-cols-3 gap-8 items-center text-sm">
          <div className="space-y-2">
            <p className="flex items-center gap-2"><Phone className="w-4 h-4 text-[#3ca9f5]" /> (XXX) XXX-XXXX</p>
            <p className="flex items-center gap-2"><Mail className="w-4 h-4 text-[#3ca9f5]" /> info@heartofthewolf.com</p>
            <p className="flex items-center gap-2"><Globe className="w-4 h-4 text-[#3ca9f5]" /> heartofthewolf.com</p>
          </div>
          <div className="text-center">
            <Image src={LOGO_URL} alt="Heart of the Wolf logo" fittingType="fit" className="h-16 w-16 mx-auto" />
            <p className="mt-3 text-xs tracking-[0.3em] uppercase text-slate-300">Train • Prepare • Respond • Save Lives</p>
          </div>
          <div className="md:text-right space-y-2">
            <p className="flex items-center gap-2 md:justify-end"><Facebook className="w-4 h-4 text-[#3ca9f5]" /> @HeartOfTheWolfLifesaving</p>
            <p className="flex items-center gap-2 md:justify-end"><Twitter className="w-4 h-4 text-[#3ca9f5]" /> @HOTW_Prepared</p>
            <div className="flex md:justify-end gap-4 pt-1">
              <Link to="/public/classes" className="hover:text-white">Classes</Link>
              <Link to="/public/booking" className="hover:text-white">Inquiry</Link>
              <Link to="/login" className="hover:text-white">Staff portal →</Link>
            </div>
          </div>
        </div>
        <div className="text-center text-xs text-slate-400 pb-6">
          © {new Date().getFullYear()} Heart of the Wolf — Lifesaving & Preparedness LLC. All rights reserved.
        </div>
      </footer>
    </div>
  );
}