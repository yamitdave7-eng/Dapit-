'use client';

import { useEffect, useState } from 'react';
import { ArrowUpDown, BadgeCheck, CreditCard, LoaderCircle, Megaphone, RotateCw } from 'lucide-react';

type Subscription = {
  business_id: string;
  plan: 'featured' | 'spotlight';
  billing_period: 'monthly' | 'yearly';
  currency: 'PHP' | 'USD';
  amount: number;
  status: 'demo_active' | 'demo_cancelled';
  started_at: string;
  expires_at: string;
  display_order: number;
  effective_status: 'active' | 'expired' | 'cancelled';
  owner_name: string;
  business: { name?: string; category?: string; image?: string } | null;
};

type Payment = {
  id: string;
  business_id: string;
  business_name: string;
  plan: 'featured' | 'spotlight';
  billing_period: 'monthly' | 'yearly';
  currency: 'PHP' | 'USD';
  amount: number;
  status: 'demo_succeeded';
  provider: 'demo';
  reference_code: string;
  paid_at: string;
};

type AdsData = { subscriptions: Subscription[]; payments: Payment[] };
const formatAmount = (amount: number, currency: 'PHP' | 'USD') => new Intl.NumberFormat(currency === 'PHP' ? 'en-PH' : 'en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);

export function AdManagementPanel() {
  const [data, setData] = useState<AdsData | null>(null);
  const [orders, setOrders] = useState<Record<string, number>>({});
  const [busyId, setBusyId] = useState('');
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/admin/ads', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not load advertiser records.');
      const next = result.data as AdsData;
      setData(next);
      setOrders(Object.fromEntries(next.subscriptions.map((item) => [item.business_id, item.display_order])));
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not load advertiser records.'); }
    finally { setBusy(false); }
  }

  useEffect(() => { void load(); }, []);

  async function update(subscription: Subscription, status = subscription.status, displayOrder = orders[subscription.business_id] ?? subscription.display_order) {
    setBusyId(subscription.business_id); setError(''); setNotice('');
    try {
      const response = await fetch('/api/admin/ads', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ businessId: subscription.business_id, status, displayOrder }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not update this advertiser.');
      setNotice(`${subscription.business?.name || 'Advertiser'} settings saved.`);
      await load();
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not update this advertiser.'); }
    finally { setBusyId(''); }
  }

  return <div className="space-y-5">
    <section className="overflow-hidden rounded-2xl border border-emerald-900/10 bg-white dark:border-[#304238] dark:bg-[#1b2821]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-700"><div><h2 className="flex items-center gap-2 font-semibold"><Megaphone className="h-4 w-4 text-emerald-700 dark:text-emerald-300" /> DAPIT Ads and homepage placements</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Manage plan order and status. Expired or cancelled plans disappear from placements automatically.</p></div><button type="button" onClick={() => void load()} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-white/5"><RotateCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} /> Refresh</button></header>
      {error && <p role="alert" className="mx-5 mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}
      {notice && <p role="status" className="mx-5 mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">{notice}</p>}
      {busy && !data ? <div className="grid min-h-32 place-items-center"><LoaderCircle className="h-6 w-6 animate-spin text-emerald-700" /></div> : data?.subscriptions.length ? <div className="divide-y divide-slate-100 dark:divide-slate-700">{data.subscriptions.map((subscription) => <article key={subscription.business_id} className="grid gap-4 p-5 lg:grid-cols-[minmax(0,1fr)_auto]"><div className="flex min-w-0 gap-3"><div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">{subscription.business?.image && <img src={subscription.business.image} alt="" className="h-full w-full object-cover" />}</div><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate text-sm font-semibold">{subscription.business?.name || 'Business listing removed'}</h3><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${subscription.effective_status === 'active' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>{subscription.effective_status}</span><span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">Demo {subscription.plan === 'spotlight' ? 'Featured + Spotlight' : 'Featured'}</span></div><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subscription.business?.category || 'Business'} · {subscription.owner_name} · {formatAmount(subscription.amount, subscription.currency)} / {subscription.billing_period === 'yearly' ? 'year' : 'month'}</p><p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Started {new Date(subscription.started_at).toLocaleDateString()} · Expires {new Date(subscription.expires_at).toLocaleDateString()}</p></div></div><div className="flex flex-wrap items-end gap-2"><label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Status<select value={subscription.status} disabled={busyId === subscription.business_id} onChange={(event) => void update(subscription, event.target.value as Subscription['status'])} className="mt-1 block rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-[#142019] dark:text-white"><option value="demo_active">Active</option><option value="demo_cancelled">Cancelled</option></select></label><label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Display order<input type="number" min="0" max="100000" value={orders[subscription.business_id] ?? subscription.display_order} disabled={busyId === subscription.business_id} onChange={(event) => setOrders((current) => ({ ...current, [subscription.business_id]: Number(event.target.value) }))} className="mt-1 block w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-[#142019] dark:text-white" /></label><button type="button" onClick={() => void update(subscription)} disabled={busyId === subscription.business_id} className="inline-flex h-[34px] items-center gap-1.5 rounded-lg bg-[#17613f] px-3 text-xs font-bold text-white hover:bg-[#104d32] disabled:opacity-50">{busyId === subscription.business_id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <ArrowUpDown className="h-3.5 w-3.5" />} Save</button></div></article>)}</div> : <p className="px-5 py-9 text-center text-sm text-slate-500 dark:text-slate-400">No advertiser subscriptions have been recorded yet.</p>}
    </section>

    <section className="overflow-hidden rounded-2xl border border-emerald-900/10 bg-white dark:border-[#304238] dark:bg-[#1b2821]">
      <header className="flex items-start gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-700"><CreditCard className="mt-0.5 h-4 w-4 text-emerald-700 dark:text-emerald-300" /><div><h2 className="font-semibold">Demo payment ledger</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Checkout creates a recorded demo receipt and subscription together. No real payment is processed.</p></div></header>
      {data?.payments.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500 dark:bg-[#142019] dark:text-slate-400"><tr><th className="px-5 py-3">Business / Reference</th><th className="px-5 py-3">Plan</th><th className="px-5 py-3">Amount</th><th className="px-5 py-3">Recorded</th><th className="px-5 py-3">Status</th></tr></thead><tbody>{data.payments.map((payment) => <tr key={payment.id} className="border-t border-slate-100 dark:border-slate-700"><td className="px-5 py-3"><span className="block font-semibold">{payment.business_name}</span><span className="mt-1 block font-mono text-[10px] text-slate-500">{payment.reference_code}</span></td><td className="px-5 py-3 capitalize">{payment.plan === 'spotlight' ? 'Featured + Spotlight' : 'Featured'} · {payment.billing_period}</td><td className="px-5 py-3 font-semibold">{formatAmount(payment.amount, payment.currency)}</td><td className="px-5 py-3 text-slate-500 dark:text-slate-400">{new Date(payment.paid_at).toLocaleString()}</td><td className="px-5 py-3"><span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300"><BadgeCheck className="h-3.5 w-3.5" /> Demo recorded</span></td></tr>)}</tbody></table></div> : <p className="px-5 py-8 text-sm text-slate-500 dark:text-slate-400">No demo payments have been recorded yet.</p>}
    </section>
  </div>;
}
