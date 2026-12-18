'use client';

import { useState, type FormEvent } from 'react';
import { LoaderCircle, X } from 'lucide-react';
import type { Business } from '@/types';
import { BusinessPhotoEditor } from '@/components/BusinessPhotoEditor';
import { uploadBusinessPhotos } from '@/lib/business-photos';

const categories: Business['category'][] = ['Café & Dining', 'Retail & Goods', 'Tech & Innovation', 'Services & Trades', 'Arts & Culture', 'Wellness & Fitness'];

export function EditBusinessModal({ business, onClose, onSaved }: { business: Business; onClose: () => void; onSaved: (business: Business) => void }) {
  const [name, setName] = useState(business.name);
  const [category, setCategory] = useState<Business['category']>(business.category);
  const [tagline, setTagline] = useState(business.tagline || '');
  const [description, setDescription] = useState(business.description || '');
  const [address, setAddress] = useState(business.address || '');
  const [neighborhood, setNeighborhood] = useState(business.neighborhood || '');
  const [phone, setPhone] = useState(business.phone || '');
  const [email, setEmail] = useState(business.email || '');
  const [website, setWebsite] = useState(business.website || '');
  const [openHours, setOpenHours] = useState(business.openHours || '');
  const [tags, setTags] = useState((business.tags || []).join(', '));
  const [hiringActive, setHiringActive] = useState(Boolean(business.hiringActive));
  const [savedPhotos, setSavedPhotos] = useState(() => [...new Set([...(business.images || []), business.image].filter(Boolean))].slice(0, 8));
  const [newPhotoFiles, setNewPhotoFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    let uploaded: Awaited<ReturnType<typeof uploadBusinessPhotos>> | undefined;
    try {
      uploaded = await uploadBusinessPhotos(newPhotoFiles);
      const images = [...savedPhotos, ...uploaded.urls];
      const response = await fetch('/api/businesses', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: business.id, name, category, tagline, description, address, neighborhood, phone, email, website, openHours, tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean), hiringActive, images }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not save the business listing.');
      onSaved(result.data as Business);
      onClose();
    } catch (caught) {
      await uploaded?.remove();
      setError(caught instanceof Error ? caught.message : 'Could not save the business listing.');
    } finally { setBusy(false); }
  }

  const inputClass = 'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm !text-slate-900 outline-none placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10 dark:border-slate-700 dark:bg-[#142019] dark:!text-white';

  return <div className="fixed inset-0 z-[65] flex items-center justify-center overflow-y-auto bg-black/55 p-3 backdrop-blur-sm sm:p-6">
    <section role="dialog" aria-modal="true" aria-labelledby="edit-business-title" className="my-auto w-full max-w-3xl overflow-hidden rounded-3xl border border-[#e4e9e4] bg-white text-[#17251d] shadow-2xl dark:border-[#304238] dark:bg-[#1b2821] dark:text-[#edf4ef]">
      <header className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4 dark:border-slate-700 sm:px-7"><div><p className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Business workspace</p><h2 id="edit-business-title" className="mt-1 text-xl font-semibold">Edit your listing</h2></div><button type="button" onClick={onClose} aria-label="Close editor" className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"><X className="h-5 w-5" /></button></header>
      <form onSubmit={save} className="max-h-[82vh] space-y-5 overflow-y-auto p-5 sm:p-7">
        <BusinessPhotoEditor initialPhotos={[...new Set([...(business.images || []), business.image].filter(Boolean))]} onChange={(photos, files) => { setSavedPhotos(photos); setNewPhotoFiles(files); setError(''); }} />
        <div className="grid gap-4 sm:grid-cols-2"><label className="text-xs font-semibold">Business name<input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} className={inputClass} /></label><label className="text-xs font-semibold">Category<select value={category} onChange={(event) => setCategory(event.target.value as Business['category'])} className={inputClass}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label></div>
        <div className="grid gap-4 sm:grid-cols-2"><label className="text-xs font-semibold">Short tagline<input maxLength={180} value={tagline} onChange={(event) => setTagline(event.target.value)} className={inputClass} /></label><label className="text-xs font-semibold">Neighborhood<input maxLength={120} value={neighborhood} onChange={(event) => setNeighborhood(event.target.value)} className={inputClass} /></label></div>
        <label className="block text-xs font-semibold">Street address<input required maxLength={240} value={address} onChange={(event) => setAddress(event.target.value)} className={inputClass} /></label>
        <label className="block text-xs font-semibold">Description<textarea rows={4} maxLength={4000} value={description} onChange={(event) => setDescription(event.target.value)} className={inputClass} /></label>
        <div className="grid gap-4 sm:grid-cols-2"><label className="text-xs font-semibold">Website<input type="url" maxLength={500} value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="https://yourbusiness.com" className={inputClass} /></label><label className="text-xs font-semibold">Opening hours<input maxLength={180} value={openHours} onChange={(event) => setOpenHours(event.target.value)} placeholder="Mon–Sat · 9am–6pm" className={inputClass} /></label></div>
        <div className="grid gap-4 sm:grid-cols-2"><label className="text-xs font-semibold">Contact phone<input maxLength={40} value={phone} onChange={(event) => setPhone(event.target.value)} className={inputClass} /></label><label className="text-xs font-semibold">Contact email<input type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} /></label></div>
        <label className="block text-xs font-semibold">Search tags <span className="font-normal text-slate-500">(separate with commas)</span><input value={tags} onChange={(event) => setTags(event.target.value)} className={inputClass} /></label>
        <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700"><input type="checkbox" checked={hiringActive} onChange={(event) => setHiringActive(event.target.checked)} className="mt-0.5 accent-emerald-700" /><span><span className="block font-semibold">We’re hiring</span><span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">Show a hiring badge on your public listing.</span></span></label>
        {error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}
        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 dark:border-slate-700 sm:flex-row sm:justify-end"><button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold dark:border-slate-600">Cancel</button><button disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#17613f] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60">{busy && <LoaderCircle className="h-4 w-4 animate-spin" />}{busy ? 'Saving changes…' : 'Save listing'}</button></div>
      </form>
    </section>
  </div>;
}
