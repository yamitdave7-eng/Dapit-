'use client';

import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Store, X } from 'lucide-react';

type PendingPhoto = { id: string; file: File; preview: string };
type PhotoChange = (savedPhotos: string[], newFiles: File[]) => void;
const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxPhotos = 8;
const maxFileSize = 5 * 1024 * 1024;

export function BusinessPhotoEditor({ initialPhotos = [], onChange, allowEmpty = false }: { initialPhotos?: string[]; onChange: PhotoChange; allowEmpty?: boolean }) {
  const [savedPhotos, setSavedPhotos] = useState(() => [...new Set(initialPhotos.filter(Boolean))].slice(0, maxPhotos));
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhoto[]>([]);
  const [error, setError] = useState('');
  const objectUrls = useRef(new Set<string>());

  useEffect(() => () => { objectUrls.current.forEach((url) => URL.revokeObjectURL(url)); }, []);

  function choosePhotos(files: FileList | null) {
    if (!files?.length) return;
    const chosen = Array.from(files);
    const available = maxPhotos - savedPhotos.length - pendingPhotos.length;
    if (chosen.length > available) {
      setError(`You can add up to ${maxPhotos} photos to one listing.`);
      return;
    }
    const invalid = chosen.find((file) => !allowedTypes.includes(file.type) || file.size > maxFileSize || file.size === 0);
    if (invalid) {
      setError('Choose JPG, PNG, or WebP photos under 5 MB each.');
      return;
    }
    const additions = chosen.map((file) => {
      const preview = URL.createObjectURL(file);
      objectUrls.current.add(preview);
      return { id: crypto.randomUUID(), file, preview };
    });
    const next = [...pendingPhotos, ...additions];
    setPendingPhotos(next);
    setError('');
    onChange(savedPhotos, next.map((photo) => photo.file));
  }

  function removeSaved(index: number) {
    const next = savedPhotos.filter((_, photoIndex) => photoIndex !== index);
    setSavedPhotos(next);
    onChange(next, pendingPhotos.map((photo) => photo.file));
  }

  function removePending(id: string) {
    const removed = pendingPhotos.find((photo) => photo.id === id);
    if (removed) {
      URL.revokeObjectURL(removed.preview);
      objectUrls.current.delete(removed.preview);
    }
    const next = pendingPhotos.filter((photo) => photo.id !== id);
    setPendingPhotos(next);
    onChange(savedPhotos, next.map((photo) => photo.file));
  }

  const photos: { id: string; src: string; savedIndex?: number; pendingId?: string }[] = [
    ...savedPhotos.map((src, index) => ({ id: `saved-${index}-${src}`, src, savedIndex: index })),
    ...pendingPhotos.map((photo) => ({ id: photo.id, src: photo.preview, pendingId: photo.id })),
  ];

  return <div className="space-y-3">
    <div className="flex flex-wrap items-end justify-between gap-2"><div><p className="text-sm font-semibold">Business photos</p><p className="mt-1 text-xs text-slate-500">Add up to {maxPhotos} photos. The first photo is the listing cover.</p></div><label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"><ImagePlus className="h-4 w-4"/>Add photos<input type="file" multiple accept={allowedTypes.join(',')} className="sr-only" onChange={(event) => { choosePhotos(event.currentTarget.files); event.currentTarget.value = ''; }} /></label></div>
    {photos.length ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{photos.map((photo, index) => <figure key={photo.id} className="relative aspect-[4/3] overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-[#142019]"><img src={photo.src} alt={`Business photo ${index + 1}`} className="h-full w-full object-cover"/><figcaption className="absolute inset-x-0 bottom-0 bg-black/55 px-2 py-1 text-[10px] font-semibold text-white">{index === 0 ? 'Cover photo' : `Photo ${index + 1}`}</figcaption><button type="button" disabled={!allowEmpty && photos.length === 1} onClick={() => photo.savedIndex !== undefined ? removeSaved(photo.savedIndex) : photo.pendingId && removePending(photo.pendingId)} aria-label={`Remove photo ${index + 1}`} title={!allowEmpty && photos.length === 1 ? 'Keep at least one listing photo' : 'Remove photo'} className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"><X className="h-4 w-4"/></button></figure>)}</div> : <div className="grid min-h-32 place-items-center rounded-xl border border-dashed border-emerald-900/20 bg-emerald-50/40 text-center text-xs text-slate-500 dark:border-white/15 dark:bg-[#142019]"><div><Store className="mx-auto mb-2 h-6 w-6 text-emerald-700"/>No photos added yet</div></div>}
    {error&&<p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{error}</p>}
  </div>;
}
