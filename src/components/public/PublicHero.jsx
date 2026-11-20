import React from 'react';
import { Image } from '@/components/ui/image';

const LOGO_URL = 'https://media.base44.com/images/public/6a8485a9b202a97da1d71f16/2e4185f9b_CompanyLogo.png';
const HERO_BG = 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80';

export default function PublicHero({ icon: Icon, eyebrow, title, subtitle, accent }) {
  return (
    <section className="relative overflow-hidden">
      <img src={HERO_BG} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-br from-[#0d2a45]/95 via-[#0d2a45]/85 to-[#0d2a45]/70" />
      <div className="relative max-w-5xl mx-auto px-4 py-14 md:py-20 text-center font-inter">
        <div className="flex items-center justify-center gap-3 mb-5">
          <Image src={LOGO_URL} alt="Heart of the Wolf" fittingType="fit" className="h-12 w-12 drop-shadow" />
          <span className="font-montserrat font-bold text-white tracking-wide">Heart of the Wolf</span>
        </div>
        {Icon && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#3ca9f5] bg-white/10 border border-white/20 rounded-full px-3 py-1 mb-4">
            <Icon className="w-3.5 h-3.5" /> {eyebrow}
          </span>
        )}
        <h1 className="font-montserrat font-extrabold text-3xl md:text-5xl text-white leading-tight">{title}</h1>
        {subtitle && <p className="mt-4 max-w-2xl mx-auto text-base md:text-lg text-slate-200">{subtitle}</p>}
        {accent && <p className="mt-5 font-montserrat font-bold text-lg md:text-xl text-[#3ca9f5]">{accent}</p>}
      </div>
    </section>
  );
}