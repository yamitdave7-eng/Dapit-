'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, BadgeCheck, CalendarClock, CreditCard, LoaderCircle, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { AdvertisingPlan, MoneyCurrency } from '@/lib/revenue';
import type { Business } from '@/types';
import { PromoCodesSection } from '@/components/PromoCodesSection';

type BillingPeriod = 'monthly' | 'yearly';
type Subscription = { plan: Exclude<AdvertisingPlan, 'none'>; billing_period: BillingPeriod; currency: MoneyCurrency; amount: number; status: string; started_at: string; expires_at: string };
type Payment = { id: string; reference_code: string; plan: Exclude<AdvertisingPlan, 'none'>; billing_period: BillingPeriod; currency: MoneyCurrency; amount: number; status: string; paid_at: string };
type AdsData = { businessId: string; currency: MoneyCurrency; prices: Record<BillingPeriod, Record<Exclude<AdvertisingPlan, 'none'>, number>>; subscription: Subscription | null; payments: Payment[] };

const money = (value: number, currency: MoneyCurrency) => new Intl.NumberFormat(currency === 'PHP' ? 'en-PH' : 'en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value);
const planName = (plan: AdvertisingPlan) => plan === 'spotlight' ? 'Featured + Spotlight' : 'Featured';

export function BusinessAdsModal({ business, onClose, onActivated }: { business: Business; onClose: () => void; onActivated: (plan: 'featured' | 'spotlight', expiresAt: string) => void }) {
  const [data, setData] = useState<AdsData | null>(null);
  const [plan, setPlan] = useState<Exclude<AdvertisingPlan, 'none'>>('featured');
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('monthly');
  const [tab, setTab] = useState<'plans' | 'payment' | 'complete'>('plans');
  const [showPromos,setShowPromos]=useState(false);
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch(`/api/business-ads?businessId=${encodeURIComponent(business.id)}`, { cache: 'no-store' }).then(async (response) => {
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not load ad plans.');
      if (active) {
        setData(result.data);
        if (result.data.subscription) {
          setPlan(result.data.subscription.plan);
          setBillingPeriod(result.data.subscription.billing_period);
        }
      }
    }).catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : 'Could not load ad plans.'); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [business.id]);

  async function completeDemoPayment() {
    if (!data || saving) return;
    setSaving(true); setError('');
    try {
      const response = await fetch('/api/business-ads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ businessId: business.id, plan, billingPeriod }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not finish the demo checkout.');
      setData((current) => current ? { ...current, subscription: result.data.subscription, payments: [result.data.payment, ...current.payments] } : current);
      onActivated(result.data.adPlacement, result.data.adPlacementExpiresAt);
      setTab('complete');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not finish the demo checkout.'); }
    finally { setSaving(false); }
  }

  const selectedPrice = data ? data.prices[billingPeriod][plan] : 0;

  return <div className="fixed inset-0 z-[75] flex items-center justify-center overflow-y-auto bg-black/60 p-3 backdrop-blur-sm sm:p-6">
    <section role="dialog" aria-modal="true" aria-labelledby="ads-dialog-title" className="my-auto w-full max-w-2xl overflow-hidden rounded-3xl border border-[#e4e9e4] bg-white text-[#17251d] shadow-2xl dark:border-[#304238] dark:bg-[#1b2821] dark:text-[#edf4ef]">
      <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 dark:border-slate-700 sm:px-7"><div><p className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">DAPIT Ads · Demo</p><h2 id="ads-dialog-title" className="mt-1 text-xl font-semibold">Promote {business.name}</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Your basic business listing stays free.</p></div><button type="button" onClick={onClose} aria-label="Close ad plans" className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"><X className="h-5 w-5" /></button></header>
      <div className="grid grid-cols-2 gap-2 px-5 pt-4 sm:grid-cols-4 sm:px-7">{[{ id: 'plans', label: '1 · Choose ad' }, { id: 'payment', label: '2 · Demo payment' }, { id: 'complete', label: '3 · Done' }].map((item) => <button key={item.id} type="button" onClick={() => { setShowPromos(false); if (item.id === 'plans') setTab('plans'); if (item.id === 'payment' && data) setTab('payment'); }} disabled={item.id === 'complete' && tab !== 'complete'} className={`rounded-xl px-2 py-2 text-xs font-bold transition ${!showPromos && tab === item.id ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200' : 'bg-slate-50 text-slate-500 dark:bg-[#142019] dark:text-slate-400'}`}>{item.label}</button>)}<button type="button" onClick={()=>setShowPromos(true)} className={`rounded-xl px-2 py-2 text-xs font-bold transition ${showPromos?'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200':'bg-slate-50 text-slate-500 dark:bg-[#142019] dark:text-slate-400'}`}>Promo codes</button></div>
      {showPromos?<div className="max-h-[65vh] space-y-5 overflow-y-auto p-5 sm:p-7"><PromoCodesSection businessId={business.id} manage /></div>:busy ? <div className="grid min-h-64 place-items-center"><LoaderCircle className="h-7 w-7 animate-spin text-emerald-700" /></div> : error && !data ? <p role="alert" className="m-6 rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{error}</p> : data && <div className="space-y-5 p-5 sm:p-7">
        {data.subscription && tab !== 'complete' && <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/25"><BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-300" /><div><p className="text-sm font-semibold">{planName(data.subscription.plan)} demo ad is active</p><p className="mt-1 text-xs text-slate-600 dark:text-slate-300">Expires {new Date(data.subscription.expires_at).toLocaleDateString()} · {data.subscription.billing_period}</p></div></div>}
        {tab === 'plans' && data.payments.length > 0 && <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700"><p className="text-sm font-semibold">Recent demo receipts</p><div className="mt-2 space-y-2">{data.payments.slice(0, 3).map((payment) => <div key={payment.id} className="flex flex-wrap items-center justify-between gap-2 text-xs"><span className="font-mono text-slate-500 dark:text-slate-400">{payment.reference_code}</span><span className="font-semibold">{money(payment.amount, payment.currency)} · {new Date(payment.paid_at).toLocaleDateString()}</span></div>)}</div><p className="mt-2 text-[10px] text-slate-500 dark:text-slate-400">Demo records only; no funds were collected.</p></div>}
        {tab === 'plans' && <>
          <div><p className="text-sm font-semibold">Choose an ad placement</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Prices are demo examples for {data.currency}. They are editable by an administrator.</p></div>
          <div className="grid gap-3 sm:grid-cols-2">{(['featured', 'spotlight'] as const).map((item) => <button key={item} type="button" aria-pressed={plan === item} onClick={() => setPlan(item)} className={`rounded-2xl border p-4 text-left transition ${plan === item ? 'border-emerald-700 bg-emerald-50/70 ring-2 ring-emerald-700/10 dark:border-emerald-400 dark:bg-emerald-950/30' : 'border-slate-200 hover:border-emerald-500 dark:border-slate-700'}`}><span className="flex items-center justify-between"><span className="inline-flex items-center gap-2 text-sm font-bold"><Sparkles className="h-4 w-4 text-emerald-700 dark:text-emerald-300" />{planName(item)}</span><span className={`h-4 w-4 rounded-full border-2 ${plan === item ? 'border-emerald-700 bg-emerald-600 shadow-[inset_0_0_0_3px_white]' : 'border-slate-300 dark:border-slate-600'}`} /></span><p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">{item === 'featured' ? 'Higher placement in matching searches and browsing results, above regular listings.' : 'Everything in Featured, plus a rotating premium slot beside the DAPIT homepage hero.'}</p><p className="mt-3 text-lg font-bold">{money(data.prices[billingPeriod][item], data.currency)}<span className="ml-1 text-xs font-normal text-slate-500">/ {billingPeriod === 'monthly' ? 'month' : 'year'}</span></p></button>)}</div>
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 p-3 dark:bg-[#142019]"><div><p className="text-sm font-semibold">Subscription period</p><p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Switch any time in this demo.</p></div><div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-[#1b2821]">{(['monthly', 'yearly'] as const).map((period) => <button key={period} type="button" aria-pressed={billingPeriod === period} onClick={() => setBillingPeriod(period)} className={`rounded-lg px-3 py-2 text-xs font-bold capitalize ${billingPeriod === period ? 'bg-[#17613f] text-white' : 'text-slate-500 dark:text-slate-300'}`}>{period}</button>)}</div></div>
          <button type="button" onClick={() => { setTab('payment'); setError(''); }} className="w-full rounded-xl bg-[#17613f] px-4 py-3 text-sm font-bold text-white hover:bg-[#104d32]">Continue to demo payment</button>
        </>}
        {tab === 'payment' && <>
          <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700"><div className="flex items-start justify-between gap-4"><div><p className="text-sm font-semibold">Order summary</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{business.name} · {planName(plan)} · {billingPeriod}</p></div><p className="text-xl font-bold">{money(selectedPrice, data.currency)}</p></div><p className="mt-3 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400"><CalendarClock className="h-4 w-4" />Demo term: {billingPeriod === 'monthly' ? 'one month' : 'one year'}</p></div>
          <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 dark:border-sky-900 dark:bg-sky-950/20"><p className="flex items-center gap-2 text-sm font-semibold text-sky-900 dark:text-sky-200"><ShieldCheck className="h-4 w-4" />Demo payment only</p><p className="mt-1 text-xs leading-5 text-sky-900/80 dark:text-sky-100/80">No real payment method is requested and no money will be charged. Completing this step records a demo receipt and activates the paid placement until its expiry.</p></div>
          {error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between"><button type="button" onClick={() => { setTab('plans'); setError(''); }} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold dark:border-slate-600"><ArrowLeft className="h-4 w-4" />Change plan</button><button type="button" onClick={() => void completeDemoPayment()} disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#17613f] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60">{saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}{saving ? 'Saving demo subscription…' : 'Complete demo payment'}</button></div>
        </>}
        {tab === 'complete' && <div className="py-5 text-center"><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"><BadgeCheck className="h-7 w-7" /></span><h3 className="mt-4 text-xl font-semibold">Demo ad is active</h3><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-600 dark:text-slate-300">{planName(plan)} is set for {business.name} on a {billingPeriod} demo term. No payment was charged.</p>{data.payments[0] && <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Demo receipt {data.payments[0].reference_code} · {money(data.payments[0].amount, data.payments[0].currency)}</p>}<button type="button" onClick={onClose} className="mt-5 rounded-xl bg-[#17613f] px-5 py-2.5 text-sm font-bold text-white">Done</button></div>}
      </div>}
    </section>
  </div>;
}
