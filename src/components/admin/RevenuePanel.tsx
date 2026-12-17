'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { defaultRevenueSettings, type AdvertisingPlan, type BusinessScale, type MoneyCurrency, type RevenueSettings } from '@/lib/revenue';

type RevenueData = {
  settings: RevenueSettings;
  estimates: Record<MoneyCurrency, { commission: number; advertising: number; listings: number }>;
  demoOnly: true;
};

const currencies: MoneyCurrency[] = ['PHP', 'USD'];
const tiers: BusinessScale[] = ['small', 'medium', 'large'];
const adPlans: Exclude<AdvertisingPlan, 'none'>[] = ['featured', 'spotlight'];
const numberFormat = (currency: MoneyCurrency, value: number) => new Intl.NumberFormat(currency === 'PHP' ? 'en-PH' : 'en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value);

export function RevenuePanel() {
  const [settings, setSettings] = useState<RevenueSettings>(defaultRevenueSettings);
  const [estimates, setEstimates] = useState<RevenueData['estimates'] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/admin/revenue', { cache: 'no-store' }).then(async (response) => {
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not load demo revenue estimates.');
      if (active) { setSettings(result.data.settings); setEstimates(result.data.estimates); }
    }).catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : 'Could not load revenue settings.'); });
    return () => { active = false; };
  }, []);

  function setBookingCount(tier: BusinessScale, value: number) {
    setSettings((current) => ({ ...current, monthlyCompletedBookings: { ...current.monthlyCompletedBookings, [tier]: value } }));
  }

  function setAverageAmount(currency: MoneyCurrency, tier: BusinessScale, value: number) {
    setSettings((current) => ({ ...current, averageTransactionAmount: { ...current.averageTransactionAmount, [currency]: { ...current.averageTransactionAmount[currency], [tier]: value } } }));
  }

  function setAdPrice(currency: MoneyCurrency, plan: Exclude<AdvertisingPlan, 'none'>, period: 'monthly' | 'yearly', value: number) {
    const key = period === 'monthly' ? 'monthlyAdPrice' : 'yearlyAdPrice';
    setSettings((current) => ({ ...current, [key]: { ...current[key], [currency]: { ...current[key][currency], [plan]: value } } }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/admin/revenue', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ settings }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not save these demo rates.');
      setSettings(result.data.settings); setEstimates(result.data.estimates); setMessage('Demo rates saved.');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not save the demo rates.'); }
    finally { setBusy(false); }
  }

  return <section className="overflow-hidden rounded-2xl border border-amber-300/60 bg-white dark:border-amber-800/60 dark:bg-[#1b2821]">
    <div className="border-b border-amber-200/70 bg-amber-50/70 px-5 py-4 dark:border-amber-900/60 dark:bg-amber-950/20"><h2 className="font-semibold">Revenue and ad pricing · Demo estimates</h2><p className="mt-1 text-sm leading-5 text-slate-600 dark:text-slate-300">These are example monthly projections only. DAPIT does not collect payments yet, so this is not money received or owed.</p></div>
    {error && <p role="alert" className="m-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{error}{error.includes('admin_revenue_settings') || error.includes('business_monetization') ? ' Run supabase/demo-revenue.sql in Supabase.' : ''}</p>}
    <div className="grid gap-3 p-5 md:grid-cols-2">
      {currencies.map((currency) => <article key={currency} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700"><p className="text-sm font-semibold">{currency === 'PHP' ? 'Philippines · PHP' : 'United States · USD'}</p><p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{estimates?.[currency].listings ?? '—'} businesses with demo estimates</p><p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Projected monthly DAPIT revenue</p><p className="text-2xl font-semibold">{estimates ? numberFormat(currency, estimates[currency].commission + estimates[currency].advertising) : '—'}</p><p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Booking commission · {estimates ? numberFormat(currency, estimates[currency].commission) : '—'}</p><p className="text-xs text-slate-500 dark:text-slate-400">Ads · {estimates ? numberFormat(currency, estimates[currency].advertising) : '—'}</p></article>)}
    </div>
    <div className="mx-5 mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/70 dark:bg-emerald-950/25 sm:p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h3 className="font-semibold">Estimated total monthly profit · before expenses</h3><p className="mt-1 max-w-2xl text-xs leading-5 text-slate-600 dark:text-slate-300">Demo estimate combining booking commissions and ad subscriptions. DAPIT does not track operating costs or receive real payments, so this is not actual net profit.</p></div><div className="flex flex-wrap gap-4 sm:gap-6">{currencies.map((currency) => <p key={currency} className="text-lg font-bold text-emerald-950 dark:text-emerald-100">{estimates ? numberFormat(currency, estimates[currency].commission + estimates[currency].advertising) : '—'}<span className="ml-1 text-xs font-medium text-slate-500 dark:text-slate-400">{currency}</span></p>)}</div></div>
    </div>
    <form onSubmit={save} className="border-t border-slate-100 p-5 dark:border-slate-700">
      <label className="block max-w-xs text-sm font-semibold">Commission rate (%)<input required type="number" min="0" max="100" step="0.1" value={settings.commissionPercent} onChange={(event) => setSettings((current) => ({ ...current, commissionPercent: Number(event.target.value) }))} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm !text-slate-900 dark:border-slate-700 dark:bg-[#142019] dark:!text-white" /><span className="mt-1 block text-xs font-normal text-slate-500">Applied only to estimated completed client bookings.</span></label>
      <div className="mt-4 grid gap-4 lg:grid-cols-3"><div className="rounded-xl bg-slate-50 p-3 dark:bg-[#142019]"><h3 className="text-sm font-semibold">Demo completed bookings / month</h3><p className="mt-1 text-xs text-slate-500">Example volume by business activity scale.</p><div className="mt-2 space-y-2">{tiers.map((tier) => <label key={tier} className="flex items-center justify-between gap-3 text-xs capitalize text-slate-500">{tier}<input required type="number" min="0" step="1" value={settings.monthlyCompletedBookings[tier]} onChange={(event) => setBookingCount(tier, Number(event.target.value))} className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm !text-slate-900 dark:border-slate-700 dark:bg-[#1b2821] dark:!text-white" /></label>)}</div></div>
        {currencies.map((currency) => <div key={currency} className="rounded-xl bg-slate-50 p-3 dark:bg-[#142019]"><h3 className="text-sm font-semibold">Average completed booking · {currency}</h3><div className="mt-2 grid grid-cols-3 gap-2">{tiers.map((tier) => <label key={tier} className="text-xs capitalize text-slate-500">{tier}<input required type="number" min="0" step="1" value={settings.averageTransactionAmount[currency][tier]} onChange={(event) => setAverageAmount(currency, tier, Number(event.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm !text-slate-900 dark:border-slate-700 dark:bg-[#1b2821] dark:!text-white" /></label>)}</div><h4 className="mt-3 text-xs font-semibold">Featured / Spotlight ad pricing</h4><div className="mt-2 grid grid-cols-2 gap-3"><div><p className="text-[11px] text-slate-500">Monthly</p>{adPlans.map((plan) => <label key={plan} className="mt-1 block text-xs capitalize text-slate-500">{plan}<input required type="number" min="0" step="1" value={settings.monthlyAdPrice[currency][plan]} onChange={(event) => setAdPrice(currency, plan, 'monthly', Number(event.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm !text-slate-900 dark:border-slate-700 dark:bg-[#1b2821] dark:!text-white" /></label>)}</div><div><p className="text-[11px] text-slate-500">Yearly</p>{adPlans.map((plan) => <label key={plan} className="mt-1 block text-xs capitalize text-slate-500">{plan}<input required type="number" min="0" step="1" value={settings.yearlyAdPrice[currency][plan]} onChange={(event) => setAdPrice(currency, plan, 'yearly', Number(event.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm !text-slate-900 dark:border-slate-700 dark:bg-[#1b2821] dark:!text-white" /></label>)}</div></div></div>)}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p role={message ? 'status' : undefined} className="text-sm text-emerald-800 dark:text-emerald-300">{message}</p><button disabled={busy} className="rounded-xl bg-[#17613f] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{busy ? 'Saving…' : 'Save demo pricing'}</button></div>
    </form>
    <p className="border-t border-slate-100 px-5 py-3 text-xs leading-5 text-slate-500 dark:border-slate-700 dark:text-slate-400">The projection uses demo completed bookings per business scale × average booking amount × commission rate, plus selected monthly ad placements. Basic listings are free. These assumptions are editable; no payment is charged or recorded.</p>
  </section>;
}
