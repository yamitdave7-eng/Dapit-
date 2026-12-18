'use client';

import type { Dispatch, SetStateAction } from 'react';
import Link from 'next/link';
import type { ActiveTab, Business } from '@/types';
import type { AccountRole } from '@/types/auth';
import { ArrowRight, BriefcaseBusiness, CalendarDays, Compass, MessageCircle, Search, Store, UsersRound } from 'lucide-react';
import { BusinessCard } from '@/components/BusinessCard';
import { SpotlightShowcase } from '@/components/SpotlightShowcase';
import { PromoCodesSection } from '@/components/PromoCodesSection';

interface MarketplaceDiscoveryProps {
  businesses: Business[];
  searchQuery: string;
  setSearchQuery: Dispatch<SetStateAction<string>>;
  setActiveTab: (tab: ActiveTab) => void;
  onSelectBusiness: (business: Business) => void;
  onOpenCreate: () => void;
  isSignedIn?: boolean;
  accountRole?: AccountRole | null;
}

const paths = [
  { tab: 'businesses' as const, label: 'Places & services', detail: 'Discover useful local finds', icon: Store },
  { tab: 'jobs' as const, label: 'Work & projects', detail: 'Find your next opportunity', icon: BriefcaseBusiness },
  { tab: 'events' as const, label: 'Events', detail: 'Make plans with your people', icon: CalendarDays },
  { tab: 'talent' as const, label: 'People & talent', detail: 'Meet skilled collaborators', icon: UsersRound },
  { tab: 'community' as const, label: 'Community', detail: 'Ideas, questions, local tips', icon: MessageCircle },
];

export function MarketplaceDiscovery({ businesses, searchQuery, setSearchQuery, setActiveTab, onSelectBusiness, onOpenCreate, isSignedIn = false, accountRole = null }: MarketplaceDiscoveryProps) {
  const rank = (business: Business) => business.adPlacement === 'spotlight' ? 2 : business.adPlacement === 'featured' ? 1 : 0;
  const featured = [...businesses].sort((a, b) => rank(b) - rank(a) || (rank(a) ? (a.adDisplayOrder || 0) - (b.adDisplayOrder || 0) : b.rating - a.rating)).slice(0, 4);
  const spotlight = businesses.filter((business) => business.adPlacement === 'spotlight')
    .sort((a, b) => (a.adDisplayOrder || 0) - (b.adDisplayOrder || 0));
  const gallery = [...businesses].sort((a, b) => b.rating - a.rating).slice(0, 3);

  return <div className="space-y-8 sm:space-y-10">
    <section className="marketplace-welcome relative isolate overflow-hidden rounded-[30px] border border-[#e5ebe4] bg-[#fcfdfc] shadow-[0_22px_64px_-44px_rgba(30,68,48,.34)] dark:border-white/10 dark:bg-[#1b2720]">
      <div className="grid lg:min-h-[370px] lg:grid-cols-[1.03fr_.97fr]">
        <div className="flex flex-col justify-center px-6 py-8 sm:px-9 sm:py-10 lg:px-11 lg:py-12">
          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-[#edf5ee] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[.12em] text-[#286441] dark:bg-emerald-950/70 dark:text-emerald-200"><Compass className="h-3.5 w-3.5" /> Your community, all in one place</span>
          <h1 className="mt-5 max-w-xl text-4xl font-semibold leading-[1.04] tracking-[-.045em] text-[#183b2a] dark:text-white sm:text-5xl">Find good things.<br /><span className="text-[#4b8b5c] dark:text-emerald-300">Meet good people.</span></h1>
          <p className="mt-4 max-w-lg text-sm leading-6 text-[#607166] dark:text-slate-300 sm:text-base">Explore independent businesses, services, work, events and talent. Shop local, find what you need, and keep the conversation going.</p>
          <form onSubmit={(event) => { event.preventDefault(); setActiveTab('all'); }} className="mt-6 flex max-w-xl items-center gap-2 rounded-2xl border border-[#e0e8e1] bg-[#f8fbf8] p-2 shadow-2xs focus-within:border-emerald-700/40 focus-within:ring-4 focus-within:ring-emerald-700/10 dark:border-white/10 dark:bg-[#131c17]">
            <Search className="ml-2 h-5 w-5 shrink-0 text-[#6f8174]" /><input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} aria-label="Search the DAPIT marketplace" placeholder="Try ‘coffee’, ‘designer’ or ‘remote work’" className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm outline-none placeholder:text-slate-400 dark:text-white" />
            <button type="submit" className="rounded-xl bg-[#1d6b47] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#155538]">Search</button>
          </form>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-[#66786d] dark:text-slate-300">
            <span>Explore nearby or online</span>
            <span className="hidden h-1 w-1 rounded-full bg-emerald-700 sm:block" />
            <button type="button" onClick={onOpenCreate} className="inline-flex items-center gap-1 font-semibold text-[#1d6b47] hover:underline dark:text-emerald-300">List your business <ArrowRight className="h-3.5 w-3.5" /></button>
            {!isSignedIn && <>
              <span className="hidden h-1 w-1 rounded-full bg-emerald-700 sm:block" />
              <Link href="/login" className="inline-flex items-center gap-1 font-semibold text-[#1d6b47] hover:underline dark:text-emerald-300">Sign in / Join the marketplace <ArrowRight className="h-3.5 w-3.5" /></Link>
            </>}
          </div>
        </div>
        <div className="relative min-h-[270px] overflow-hidden bg-[#e9efe8] p-3 dark:bg-[#142019] sm:p-4 lg:min-h-[330px]">
          {spotlight.length ? <SpotlightShowcase businesses={spotlight} onSelectBusiness={onSelectBusiness} /> : gallery.length ? <div className="grid h-full min-h-[246px] grid-cols-[1.16fr_.84fr] grid-rows-2 gap-3 lg:min-h-[298px]">
            <button type="button" onClick={() => onSelectBusiness(gallery[0])} className="group relative row-span-2 overflow-hidden rounded-[24px] text-left"><img src={gallery[0].image} alt={gallery[0].name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" /><span className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/5 to-black/5" /><span className="absolute bottom-5 left-5 right-5 text-white"><span className="text-[11px] font-semibold uppercase tracking-[.16em] text-white/80">A local favorite</span><span className="mt-1 block truncate text-xl font-semibold">{gallery[0].name}</span><span className="mt-1 block truncate text-xs text-white/85">{gallery[0].neighborhood} · {gallery[0].category}</span></span></button>
            {gallery.slice(1, 3).map((business) => <button key={business.id} type="button" onClick={() => onSelectBusiness(business)} className="group relative overflow-hidden rounded-[22px] text-left"><img src={business.image} alt={business.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" /><span className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" /><span className="absolute inset-x-4 bottom-4 truncate text-sm font-semibold text-white">{business.name}</span></button>)}
          </div> : <div className="grid h-full place-items-center rounded-[24px] bg-gradient-to-br from-[#dcebdd] via-[#f7f2e7] to-[#f4e7d9] text-center dark:from-[#1c382a] dark:via-[#202c25] dark:to-[#302b20]"><div><Store className="mx-auto h-10 w-10 text-[#39704f] dark:text-emerald-300" /><p className="mt-3 font-semibold text-[#214531] dark:text-emerald-100">Good things start here</p><p className="mt-1 text-sm text-[#597365] dark:text-slate-300">Your first local listings will appear soon.</p></div></div>}
          {!spotlight.length && <div className="pointer-events-none absolute right-7 top-7 rounded-full border border-white/60 bg-white/90 px-3 py-2 text-[11px] font-semibold text-[#28553a] shadow-sm backdrop-blur dark:border-white/10 dark:bg-[#18241d]/90 dark:text-emerald-200">Local finds, made easy</div>}
        </div>
      </div>
    </section>

    <nav aria-label="Explore marketplace categories" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
      {paths.map(({ tab, label, detail, icon: Icon }) => <button key={tab} type="button" onClick={() => setActiveTab(tab)} className="group flex min-h-[82px] items-center gap-3 rounded-2xl border border-[#e5ebe4] bg-[#fcfdfc] px-4 py-3 text-left transition hover:-translate-y-0.5 hover:border-emerald-700/25 hover:shadow-sm dark:border-white/10 dark:bg-[#1b2720]"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#edf5ee] text-[#286441] transition group-hover:bg-[#dfecdf] dark:bg-emerald-950/70 dark:text-emerald-300"><Icon className="h-5 w-5" /></span><span className="min-w-0"><span className="block truncate text-sm font-semibold">{label}</span><span className="mt-1 block truncate text-[11px] text-slate-500">{detail}</span></span></button>)}
    </nav>

    <PromoCodesSection allowRedeem={accountRole==='student'||accountRole==='resident'} />

    <section className="space-y-4">
      <header className="flex items-end justify-between gap-3"><div><p className="text-[11px] font-bold uppercase tracking-[.14em] text-emerald-800 dark:text-emerald-300">Made for your neighborhood</p><h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-[28px]">Featured businesses</h2><p className="mt-1 text-sm text-slate-500">Active advertisers appear first, followed by local favorites.</p></div><button type="button" onClick={() => setActiveTab('businesses')} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[#1d6b47] hover:underline dark:text-emerald-300">Explore all <ArrowRight className="h-4 w-4" /></button></header>
      {featured.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{featured.map((business) => <BusinessCard key={business.id} business={business} onSelect={onSelectBusiness} />)}</div> : <div className="rounded-3xl border border-dashed border-emerald-900/20 bg-[#fcfdfc] px-6 py-9 text-center dark:border-white/15 dark:bg-[#1b2720]"><Store className="mx-auto h-8 w-8 text-emerald-700 dark:text-emerald-300" /><p className="mt-3 font-semibold">The marketplace is warming up</p><p className="mt-1 text-sm text-slate-500">Be the first to introduce a great local business or service.</p><button type="button" onClick={onOpenCreate} className="mt-4 rounded-xl bg-[#1d6b47] px-4 py-2.5 text-sm font-semibold text-white">Add your business</button></div>}
    </section>
  </div>;
}
