'use client';

import { Building2, ImagePlus, Megaphone, PenLine, Plus } from 'lucide-react';
import type { Business } from '@/types';

export function MyBusinessesView({ businesses, onAdd, onEdit, onManageAds }: {
  businesses: Business[];
  onAdd: () => void;
  onEdit: (business: Business) => void;
  onManageAds: (business: Business) => void;
}) {
  return <section className="space-y-5">
    <header className="flex flex-col justify-between gap-4 rounded-3xl border border-emerald-900/10 bg-gradient-to-br from-[#e7f2e7] via-[#f7f5ea] to-[#e7efeb] p-6 dark:border-[#304238] dark:from-[#1b382a] dark:via-[#222c23] dark:to-[#202f28] sm:flex-row sm:items-center sm:p-8">
      <div><p className="text-xs font-bold uppercase tracking-[.14em] text-emerald-800 dark:text-emerald-300">Listing management</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">My Businesses</h1><p className="mt-2 max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-300">Edit your business details and photos, or manage optional ad placements. Basic listings remain free.</p></div>
      <button type="button" onClick={onAdd} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#17613f] px-4 py-3 text-sm font-bold text-white hover:bg-[#104d32]"><Plus className="h-4 w-4" />Add a business</button>
    </header>
    {businesses.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{businesses.map((business) => <article key={business.id} className="overflow-hidden rounded-2xl border border-[#e4e9e4] bg-white shadow-sm dark:border-[#304238] dark:bg-[#1b2821]">
      <div className="relative h-44 bg-slate-100 dark:bg-slate-800"><img src={business.image} alt={`${business.name} listing`} className="h-full w-full object-cover" />{business.adPlacement && <span className="absolute left-3 top-3 rounded-full bg-emerald-950/85 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-white">{business.adPlacement === 'spotlight' ? 'Featured + Spotlight' : 'Featured'}</span>}</div>
      <div className="p-4"><p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">{business.category}</p><h2 className="mt-1 truncate text-lg font-semibold">{business.name}</h2><p className="mt-1 truncate text-sm text-slate-500 dark:text-slate-400">{business.address}</p><div className="mt-4 grid grid-cols-2 gap-2"><button type="button" onClick={() => onEdit(business)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-white/5"><PenLine className="h-4 w-4" />Edit listing</button><button type="button" onClick={() => onManageAds(business)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm font-semibold text-emerald-950 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-200 dark:hover:bg-emerald-950"><Megaphone className="h-4 w-4" />Ads & billing</button></div>
        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400"><ImagePlus className="h-3.5 w-3.5" />You can replace the listing photo from Edit listing.</p>
      </div>
    </article>)}</div> : <div className="rounded-2xl border border-dashed border-emerald-900/20 bg-white p-10 text-center dark:border-emerald-900/60 dark:bg-[#1b2821]"><Building2 className="mx-auto h-8 w-8 text-slate-300" /><h2 className="mt-3 font-semibold">No business listings yet</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Add your first business. You can edit its details and photo here later.</p><button type="button" onClick={onAdd} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#17613f] px-4 py-2.5 text-sm font-bold text-white"><Plus className="h-4 w-4" />Add a business</button></div>}
  </section>;
}
