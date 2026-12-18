'use client';

import { useEffect, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import type { Business } from '@/types';
import { DapitLogo } from '@/components/DapitLogo';

export function SpotlightShowcase({ businesses, onSelectBusiness }: { businesses: Business[]; onSelectBusiness: (business: Business) => void }) {
  const signature = businesses.map((business) => business.id).join('|');
  const slides = businesses.flatMap((business, index) => [
    { id: `dapit-${index}`, business: null as Business | null },
    { id: business.id, business },
  ]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    setActive(0);
    if (slides.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setActive((current) => (current + 1) % slides.length), 2500);
    return () => window.clearInterval(timer);
  // The ID signature changes only when the advertisers change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  return <section aria-label="DAPIT Spotlight advertisers" className="relative h-full min-h-[270px] overflow-hidden rounded-[24px] border border-[#dce7dc] bg-[#eef4ee] shadow-sm dark:border-white/10 dark:bg-[#142019] lg:min-h-[330px]">
    <div className="absolute inset-0">
      {slides.map((slide, index) => slide.business ? <button key={slide.id} type="button" onClick={() => onSelectBusiness(slide.business!)} aria-hidden={active !== index} tabIndex={active === index ? 0 : -1} className={`absolute inset-0 h-full w-full text-left transition-all duration-700 ease-out ${active === index ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-2 opacity-0'}`}>
        <img src={slide.business.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <span className="absolute inset-0 bg-gradient-to-t from-[#09160f]/90 via-[#09160f]/15 to-[#09160f]/30" />
        <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/35 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.14em] text-white backdrop-blur"><Sparkles className="h-3.5 w-3.5 text-amber-300" /> Sponsored · Spotlight</span>
        <span className="absolute inset-x-5 bottom-5 flex items-end gap-3 text-white sm:inset-x-6 sm:bottom-6">
          <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl border border-white/60 bg-white p-1 shadow-lg"><img src={slide.business.image} alt={`${slide.business.name} logo`} className="h-full w-full rounded-xl object-cover" /></span>
          <span className="min-w-0 flex-1"><span className="block truncate text-xl font-semibold tracking-tight sm:text-2xl">{slide.business.name}</span><span className="mt-1 block truncate text-xs text-white/85">{slide.business.category} · {slide.business.neighborhood}</span></span>
          <ArrowUpRight className="mb-1 h-5 w-5 shrink-0" />
        </span>
      </button> : <div key={slide.id} aria-hidden={active !== index} className={`absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-[#e5f0e6] via-[#f5f7f1] to-[#dfece0] px-5 text-center transition-all duration-700 ease-out dark:from-[#1c382a] dark:via-[#202c25] dark:to-[#17291f] ${active === index ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}>
        <span className="mb-4 rounded-full border border-emerald-900/10 bg-white/75 px-3 py-1 text-[10px] font-bold uppercase tracking-[.16em] text-emerald-900 dark:border-white/10 dark:bg-black/10 dark:text-emerald-200">DAPIT Spotlight</span>
        <DapitLogo className="h-11 max-w-[70%] object-contain dark:brightness-0 dark:invert sm:h-14" />
        <p className="mt-4 max-w-xs text-sm leading-5 text-[#526b59] dark:text-slate-300">A clearer place to find the local businesses worth knowing.</p>
      </div>)}
    </div>
    <div className="absolute bottom-3 right-4 z-10 inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/35 p-1 text-white backdrop-blur" aria-label="Spotlight carousel controls">
      <button type="button" aria-label="Previous Spotlight slide" onClick={() => setActive((current) => (current - 1 + slides.length) % slides.length)} className="rounded-full p-1.5 transition hover:bg-white/15"><ChevronLeft className="h-4 w-4" /></button>
      <span aria-live="polite" className="min-w-10 text-center text-[10px] font-semibold tabular-nums">{active + 1} / {slides.length}</span>
      <button type="button" aria-label="Next Spotlight slide" onClick={() => setActive((current) => (current + 1) % slides.length)} className="rounded-full p-1.5 transition hover:bg-white/15"><ChevronRight className="h-4 w-4" /></button>
    </div>
  </section>;
}
