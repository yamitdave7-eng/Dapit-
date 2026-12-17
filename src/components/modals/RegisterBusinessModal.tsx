'use client';

import React, { useEffect, useState } from 'react';
import { Business } from '@/types';
import { X, Store } from 'lucide-react';

interface RegisterBusinessModalProps {
  onClose: () => void;
  onSuccess: (business: Business) => void;
}

export const RegisterBusinessModal: React.FC<RegisterBusinessModalProps> = ({
  onClose,
  onSuccess,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Business['category']>('Café & Dining');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [neighborhood, setNeighborhood] = useState('University District');
  const [country, setCountry] = useState<'Philippines' | 'United States'>('Philippines');
  const [operatingTier, setOperatingTier] = useState<'small' | 'medium' | 'large'>('small');
  const [adPlan, setAdPlan] = useState<'none' | 'featured' | 'spotlight'>('none');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [openHours, setOpenHours] = useState('Mon-Sat: 8:00 AM - 7:00 PM');
  const [tags, setTags] = useState('Local, Community, Eco-friendly');
  const [hiringActive, setHiringActive] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => () => { if (imagePreview) URL.revokeObjectURL(imagePreview); }, [imagePreview]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/businesses', {
        method: 'POST',
        body: (() => {
          const form = new FormData();
          Object.entries({ name, category, tagline, description, address, neighborhood, country, operatingTier, adPlan, phone, email, website, openHours, tags: JSON.stringify(tags.split(',').map((tag) => tag.trim()).filter(Boolean)), hiringActive: String(hiringActive) }).forEach(([key, value]) => form.append(key, value));
          if (imageFile) form.append('imageFile', imageFile);
          return form;
        })(),
      });

      const json = await res.json();
      if (json.success) {
        onSuccess(json.data);
        onClose();
      } else {
        setError(json.error || 'Failed to register business');
      }
    } catch (err) {
      console.error(err);
      setError('Could not connect. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl overflow-hidden my-8 border border-emerald-100 dark:border-slate-800 transition-colors">
        <div className="p-6 bg-emerald-700 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Store className="w-5 h-5" />
            <div>
              <h2 className="text-lg font-black text-white">Register Your Local Business</h2>
              <p className="text-xs text-emerald-100">List on LocalLens to promote services, host events & hire local talent</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto text-slate-900 dark:text-white">
          <div>
            <label className="mb-2 block text-xs font-bold text-slate-700 dark:text-slate-300">Business photos</label>
            <div className="grid gap-3 sm:grid-cols-[160px_minmax(0,1fr)]">
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-dashed border-emerald-900/20 bg-emerald-50 dark:border-white/15 dark:bg-[#142019]">
                {imagePreview ? <img src={imagePreview} alt="Business photo preview" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center px-3 text-center text-xs text-slate-500"><Store className="mb-2 h-6 w-6 text-emerald-700" />Photo preview</div>}
              </div>
              <div className="flex flex-col justify-center rounded-2xl bg-slate-50 p-4 dark:bg-[#142019]">
                <p className="text-sm font-semibold">Show customers what makes your place special</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">Upload a JPG, PNG, or WebP photo, up to 5 MB.</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800">{imageFile ? 'Choose another' : 'Upload a photo'}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) { setError('Choose a JPG, PNG, or WebP photo smaller than 5 MB.'); event.target.value = ''; return; }
                    setError(''); setImageFile(file); setImagePreview(URL.createObjectURL(file)); event.currentTarget.value = '';
                  }} /></label>
                  {imageFile && <button type="button" onClick={() => { setImageFile(null); setImagePreview(''); }} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-slate-600 dark:text-slate-300">Remove photo</button>}
                </div>
              </div>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Business Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. Maple Leaf Bakery & Books"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Business['category'])}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="Café & Dining">Café & Dining</option>
                <option value="Retail & Goods">Retail & Goods</option>
                <option value="Tech & Innovation">Tech & Innovation</option>
                <option value="Services & Trades">Services & Trades</option>
                <option value="Arts & Culture">Arts & Culture</option>
                <option value="Wellness & Fitness">Wellness & Fitness</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Neighborhood *</label>
              <input
                type="text"
                required
                placeholder="e.g. University District"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-900/10 bg-emerald-50/60 p-4 dark:border-white/10 dark:bg-emerald-950/20">
            <h3 className="text-sm font-bold">Free listing and optional demo estimates</h3>
            <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">Basic business listings are free. Country, activity scale, and an optional ad placement help the admin panel show demo projections. DAPIT does not charge or collect payment.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className="text-xs font-semibold">Country<select value={country} onChange={(event) => setCountry(event.target.value as typeof country)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"><option>Philippines</option><option>United States</option></select></label>
              <label className="text-xs font-semibold">Business activity scale<select value={operatingTier} onChange={(event) => setOperatingTier(event.target.value as typeof operatingTier)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs capitalize text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select></label>
              <label className="text-xs font-semibold">Optional ad placement<select value={adPlan} onChange={(event) => setAdPlan(event.target.value as typeof adPlan)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"><option value="none">No ad (free)</option><option value="featured">Featured ad</option><option value="spotlight">Spotlight ad</option></select></label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Website</label>
            <input type="url" placeholder="https://yourbusiness.com" value={website} onChange={(e) => setWebsite(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Street Address *</label>
            <input
              type="text"
              required
              placeholder="e.g. 520 University Way"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Short Tagline</label>
            <input
              type="text"
              placeholder="One line explaining what makes your shop special"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Full Description</label>
            <textarea
              rows={2}
              placeholder="Tell neighborhood residents and students about your story and offerings..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Contact Phone</label>
              <input
                type="text"
                placeholder="(555) 000-0000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Contact Email</label>
              <input
                type="email"
                placeholder="contact@business.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Opening Hours</label>
              <input
                type="text"
                placeholder="Mon-Sun: 8am - 8pm"
                value={openHours}
                onChange={(e) => setOpenHours(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Tags (comma separated)</label>
              <input
                type="text"
                placeholder="Organic, Study Friendly, WiFi"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="flex items-center space-x-2 pt-2">
            <input
              type="checkbox"
              id="hiring"
              checked={hiringActive}
              onChange={(e) => setHiringActive(e.target.checked)}
              className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4"
            />
            <label htmlFor="hiring" className="text-xs font-medium text-slate-700 dark:text-slate-300">
              We are actively hiring workers (Display &quot;Hiring&quot; badge on directory)
            </label>
          </div>

          <div className="pt-3">
            {error && <p role="alert" className="mb-3 rounded-xl bg-rose-50 px-3 py-2.5 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-emerald-600/20 disabled:opacity-50"
            >
              {loading ? 'Registering...' : 'Register Business on DAPIT'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
