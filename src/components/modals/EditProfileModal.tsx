'use client';

import { useEffect, useState } from 'react';
import { Camera, LoaderCircle, X } from 'lucide-react';
import type { AccountProfile } from '@/types/auth';

export function EditProfileModal({ profile, onClose, onSaved }: {
  profile: AccountProfile;
  onClose: () => void;
  onSaved: (profile: AccountProfile) => void;
}) {
  const [name, setName] = useState(profile.display_name || '');
  const [location, setLocation] = useState(profile.location || '');
  const [bio, setBio] = useState(profile.bio || '');
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState(profile.avatar_url || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!photo) return;
    const objectUrl = URL.createObjectURL(photo);
    setPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [photo]);

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const form = new FormData();
      form.set('display_name', name);
      form.set('location', location);
      form.set('bio', bio);
      form.set('avatar_url', profile.avatar_url || '');
      if (photo) form.set('avatarFile', photo);
      const response = await fetch('/api/auth/me', { method: 'PATCH', body: form });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not save your profile.');
      onSaved(result.data);
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save your profile.');
    } finally { setSaving(false); }
  };

  return <div className="fixed inset-0 z-[100] grid place-items-center bg-black/55 p-3 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="edit-profile-title" className="max-h-[94vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-white/70 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-[#18241d] sm:p-7">
      <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.14em] text-emerald-800 dark:text-emerald-300">Account settings</p><h1 id="edit-profile-title" className="mt-1 text-2xl font-semibold">Edit profile</h1><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Update how people see you around DAPIT.</p></div><button type="button" aria-label="Close" onClick={onClose} className="rounded-xl p-2 hover:bg-slate-100 dark:hover:bg-white/10"><X className="h-5 w-5" /></button></div>
      <form onSubmit={save} className="mt-6 space-y-4">
        <div className="flex items-center gap-4"><div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full bg-emerald-50 text-2xl font-bold text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">{preview ? <img src={preview} alt="Profile preview" className="h-full w-full object-cover" /> : name.charAt(0).toUpperCase()}</div><label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-white/5"><Camera className="h-4 w-4" />Choose photo<input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const selected = event.target.files?.[0]; if (selected && selected.size <= 5 * 1024 * 1024) { setPhoto(selected); setError(''); } else if (selected) setError('Choose a photo smaller than 5 MB.'); }} /></label><span className="text-xs text-slate-500">JPG, PNG, or WebP · up to 5 MB</span></div>
        <label className="block text-sm font-medium">Display name<input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-emerald-600 dark:border-slate-700 dark:bg-[#111a16]" /></label>
        <label className="block text-sm font-medium">Location<input maxLength={120} value={location} onChange={(event) => setLocation(event.target.value)} placeholder="City, region, or country" className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-emerald-600 dark:border-slate-700 dark:bg-[#111a16]" /></label>
        <label className="block text-sm font-medium">About you<textarea maxLength={500} rows={4} value={bio} onChange={(event) => setBio(event.target.value)} placeholder="Share a little about yourself…" className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-emerald-600 dark:border-slate-700 dark:bg-[#111a16]" /><span className="mt-1 block text-right text-[11px] text-slate-500">{bio.length}/500</span></label>
        {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-700"><button type="button" onClick={onClose} disabled={saving} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold dark:border-slate-700">Cancel</button><button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#17613f] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{saving && <LoaderCircle className="h-4 w-4 animate-spin" />}{saving ? 'Saving…' : 'Save profile'}</button></div>
      </form>
    </section>
  </div>;
}
