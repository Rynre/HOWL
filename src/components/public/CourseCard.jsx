import React from 'react';
import { Image } from '@/components/ui/image';

/**
 * Split course card: ~60% clean text area, ~40% contextual image that fades
 * into the text via a gradient blend (no hard divider). Per-card palette and
 * subtle hover lift + image zoom.
 */
export default function CourseCard({ icon: Icon, title, description, image, color }) {
  return (
    <div className="group relative grid grid-cols-1 md:grid-cols-2 rounded-2xl overflow-hidden shadow-md ring-1 ring-neutral-200 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 bg-white">
      {/* Image side */}
      <div className="relative order-1 md:order-2 overflow-hidden min-h-[190px]">
        <Image
          src={image}
          alt={title}
          fittingType="fill"
          className="absolute inset-0 w-full h-full transition-transform duration-500 group-hover:scale-105"
        />
        {/* mobile: bottom fade into text */}
        <div
          className="md:hidden absolute inset-0 pointer-events-none"
          style={{ background: 'linear-gradient(to top, #ffffff 5%, rgba(255,255,255,0) 45%)' }}
        />
        {/* desktop: left fade into text + color atmosphere */}
        <div
          className="hidden md:block absolute inset-0 pointer-events-none"
          style={{
            background: `linear-gradient(to right, #ffffff 0%, rgba(255,255,255,0.55) 10%, rgba(255,255,255,0) 32%), linear-gradient(to top, ${color}cc, ${color}11)`,
          }}
        />
      </div>

      {/* Text side */}
      <div className="relative order-2 md:order-1 z-10 p-6 md:p-7 flex flex-col justify-center bg-white md:bg-gradient-to-r md:from-white md:via-white/95 md:to-white/80">
        <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4 shadow-sm" style={{ backgroundColor: color }}>
          <Icon className="w-6 h-6 text-white" />
        </div>
        <h3 className="font-montserrat font-bold text-lg md:text-xl uppercase tracking-wide leading-tight" style={{ color }}>
          {title}
        </h3>
        <p className="mt-2 text-sm text-neutral-700 font-inter">{description}</p>
      </div>
    </div>
  );
}