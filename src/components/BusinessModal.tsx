'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Business, Job, Event } from '@/types';
import type { AccountProfile } from '@/types/auth';
import {
  X,
  MapPin,
  Phone,
  Mail,
  Globe,
  Clock,
  Star,
  CheckCircle2,
  Briefcase,
  Calendar,
  ArrowRight,
  MessageCircle,
  Send,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

interface BusinessModalProps {
  business: Business | null;
  profile?: AccountProfile | null;
  onClose: () => void;
  jobs: Job[];
  events: Event[];
  onApplyJob: (job: Job) => void;
  onRsvpEvent: (event: Event) => void;
  onOpenConversation?: (ownerId: string) => void;
}

function safeWebsiteUrl(raw?: string) {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) return `https://${trimmed}`;
  return '';
}

export const BusinessModal: React.FC<BusinessModalProps> = ({
  business,
  profile,
  onClose,
  jobs,
  events,
  onApplyJob,
  onRsvpEvent,
  onOpenConversation,
}) => {
  const router = useRouter();
  const [inquirySent, setInquirySent] = useState(false);
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [inquiryError, setInquiryError] = useState('');
  const [gallery, setGallery] = useState<{ businessId: string; index: number }>({ businessId: '', index: 0 });
  const activeBusinessId = business?.id;
  const photoCount = business ? new Set([...(business.images || []), business.image].filter(Boolean)).size : 0;

  useEffect(() => {
    if (!activeBusinessId || photoCount < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setGallery((current) => ({
      businessId: activeBusinessId,
      index: current.businessId === activeBusinessId ? (current.index + 1) % photoCount : 1 % photoCount,
    })), 5000);
    return () => window.clearInterval(timer);
  }, [activeBusinessId, photoCount]);

  if (!business) return null;

  const businessJobs = jobs.filter(
    (j) => j.businessId === business.id || j.businessName.toLowerCase() === business.name.toLowerCase()
  );
  const businessEvents = events.filter(
    (e) => e.businessId === business.id || e.businessName.toLowerCase() === business.name.toLowerCase()
  );
  const websiteHref = safeWebsiteUrl(business.website);
  const isOwnListing = Boolean(profile && business.ownerId && profile.id === business.ownerId);
  const photos = [...new Set([...(business.images || []), business.image].filter(Boolean))];
  const photoIndex = gallery.businessId === business.id ? gallery.index % photos.length : 0;
  const showPhoto = (index: number) => setGallery({ businessId: business.id, index: (index + photos.length) % photos.length });

  const handleSendInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inquiryMessage.trim();
    if (!trimmed || sending) return;

    if (!profile) {
      router.push('/login?next=/');
      return;
    }

    if (!business.ownerId) {
      if (business.email) {
        window.location.href = `mailto:${business.email}?subject=${encodeURIComponent(`Inquiry about ${business.name}`)}&body=${encodeURIComponent(trimmed)}`;
        setInquirySent(true);
        setInquiryMessage('');
      } else {
        setInquiryError('Direct messaging is unavailable for this sample listing.');
      }
      return;
    }

    setSending(true);
    setInquiryError('');
    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientId: business.ownerId,
          message: `[${business.name}] ${trimmed}`,
        }),
      });
      const result = await response.json();
      if (response.status === 401) {
        router.push('/login?next=/');
        return;
      }
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Could not send your message.');
      }
      setInquirySent(true);
      setInquiryMessage('');
    } catch (caught) {
      setInquiryError(caught instanceof Error ? caught.message : 'Could not send your message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0d1712]/60 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-[#fcfdfc] dark:bg-[#1b2720] rounded-3xl shadow-2xl overflow-hidden my-8 max-h-[90vh] flex flex-col border border-[#e5ebe4] dark:border-white/10 transition-colors">
        {/* Header Cover */}
        <div className="relative h-60 w-full shrink-0 bg-slate-100 dark:bg-[#131c17]">
          <img
            key={photos[photoIndex] || business.image}
            src={photos[photoIndex] || business.image}
            alt={`${business.name} photo ${photoIndex + 1} of ${photos.length}`}
            className="h-full w-full object-cover transition-opacity duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />

          {photos.length > 1 && <>
            <button type="button" onClick={() => showPhoto(photoIndex - 1)} aria-label="Previous business photo" className="absolute left-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white backdrop-blur transition hover:bg-black/75"><ChevronLeft className="h-5 w-5" /></button>
            <button type="button" onClick={() => showPhoto(photoIndex + 1)} aria-label="Next business photo" className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white backdrop-blur transition hover:bg-black/75"><ChevronRight className="h-5 w-5" /></button>
            <div className="absolute right-4 top-4 rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-semibold text-white" aria-live="polite">{photoIndex + 1} / {photos.length}</div>
            <div className="absolute left-1/2 top-4 z-10 flex -translate-x-1/2 gap-1.5">{photos.map((photo, index) => <button key={`${index}-${photo}`} type="button" onClick={() => showPhoto(index)} aria-label={`Show business photo ${index + 1}`} aria-current={photoIndex === index} className={`h-1.5 rounded-full transition-all ${photoIndex === index ? 'w-5 bg-white' : 'w-1.5 bg-white/55 hover:bg-white/85'}`} />)}</div>
          </>}

          {/* Close button */}
          <button
            onClick={onClose}
            aria-label="Close business details"
            className="absolute top-4 right-4 p-2 rounded-full bg-black/45 hover:bg-black/75 text-white backdrop-blur-xs transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Title & Category over image */}
          <div className="absolute bottom-4 left-6 right-6 text-white">
            <div className="flex items-center space-x-2 mb-1.5">
              <span className="bg-[#1d6b47] text-white text-[11px] font-bold px-3 py-0.5 rounded-full">
                {business.category}
              </span>
              {business.isVerified && (
                <span className="bg-teal-600/90 text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-full flex items-center space-x-1">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Verified Partner</span>
                </span>
              )}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white drop-shadow-xs">
              {business.name}
            </h2>
            <div className="flex items-center space-x-2 text-xs text-slate-200 mt-1">
              <MapPin className="w-3.5 h-3.5" />
              <span>{business.address} • {business.neighborhood}</span>
              <span>•</span>
              <div className="flex items-center space-x-1 text-amber-300 font-bold">
                <Star className="w-3.5 h-3.5 fill-amber-300" />
                <span>{business.rating} ({business.reviewsCount} reviews)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Body Content */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-6 flex-1 text-[#1b2a22] dark:text-[#ecf3ee]">
          {/* About Section */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">About this Business</h3>
            <p className="mt-2 text-slate-700 dark:text-slate-300 text-sm leading-relaxed">
              {business.description || business.tagline}
            </p>
            <div className="flex flex-wrap gap-1.5 mt-3">
              {business.tags.map((t, i) => (
                <span key={i} className="text-xs bg-[#eef4ee] dark:bg-[#131c17] text-slate-700 dark:text-slate-300 px-2.5 py-1 rounded-lg font-medium">
                  #{t}
                </span>
              ))}
            </div>
          </div>

          {/* Contact & Hours Quick Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-[#f6f8f5] dark:bg-[#131c17] rounded-2xl border border-[#e5ebe4] dark:border-white/10 text-xs">
            <div className="flex items-center space-x-2.5 text-slate-700 dark:text-slate-300">
              <Clock className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span><strong>Hours:</strong> {business.openHours}</span>
            </div>
            <div className="flex items-center space-x-2.5 text-slate-700 dark:text-slate-300">
              <Phone className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span><strong>Phone:</strong> {business.phone || 'Not listed'}</span>
            </div>
            <div className="flex items-center space-x-2.5 text-slate-700 dark:text-slate-300">
              <Mail className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span className="truncate"><strong>Email:</strong> {business.email || 'Not listed'}</span>
            </div>
            <div className="flex items-center space-x-2.5 text-slate-700 dark:text-slate-300">
              <Globe className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              {websiteHref ? (
                <a
                  href={websiteHref}
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-700 dark:text-emerald-400 hover:underline truncate"
                >
                  {business.website}
                </a>
              ) : (
                <span className="text-slate-500">No website listed</span>
              )}
            </div>
          </div>

          {/* Integrated Career Opportunities */}
          <div className="p-5 bg-[#f2f8f3] dark:bg-emerald-950/30 rounded-2xl border border-emerald-900/10 dark:border-emerald-800/40">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-2">
                <Briefcase className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                  Active Vacancies ({businessJobs.length})
                </h4>
              </div>
              <span className="text-[11px] bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-300 font-bold px-2.5 py-0.5 rounded-full">
                Hiring Talent
              </span>
            </div>

            {businessJobs.length === 0 ? (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                No open vacancies currently listed. Check back soon for new openings!
              </p>
            ) : (
              <div className="space-y-3">
                {businessJobs.map((job) => (
                  <div
                    key={job.id}
                    className="p-4 bg-[#fcfdfc] dark:bg-[#131c17] rounded-xl border border-emerald-900/10 dark:border-white/10 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-slate-900 dark:text-white text-sm">{job.title}</span>
                        <span className="text-[10px] bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold px-2 py-0.5 rounded">
                          {job.jobType}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{job.salaryRange} • {job.workplaceType}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-1">{job.description}</p>
                    </div>

                    <button
                      onClick={() => {
                        onClose();
                        onApplyJob(job);
                      }}
                      className="px-4 py-2 bg-[#1d6b47] hover:bg-[#155538] text-white rounded-xl text-xs font-bold transition-colors shrink-0 flex items-center justify-center space-x-1 shadow-2xs"
                    >
                      <span>Apply Now</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Integrated Community Events */}
          <div className="p-5 bg-[#f2f7f7] dark:bg-teal-950/30 rounded-2xl border border-teal-900/10 dark:border-teal-800/40">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-2">
                <Calendar className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                  Upcoming Events ({businessEvents.length})
                </h4>
              </div>
              <span className="text-[11px] bg-teal-100 dark:bg-teal-900 text-teal-800 dark:text-teal-300 font-bold px-2.5 py-0.5 rounded-full">
                Workshops & Gatherings
              </span>
            </div>

            {businessEvents.length === 0 ? (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                No events scheduled at this moment. Stay tuned for future community meetups.
              </p>
            ) : (
              <div className="space-y-3">
                {businessEvents.map((evt) => (
                  <div
                    key={evt.id}
                    className="p-4 bg-[#fcfdfc] dark:bg-[#131c17] rounded-xl border border-teal-900/10 dark:border-white/10 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white text-sm">{evt.title}</span>
                      <p className="text-xs text-teal-700 dark:text-teal-400 font-medium mt-0.5">
                        {evt.date} • {evt.time} ({evt.price})
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-1">{evt.description}</p>
                    </div>

                    <button
                      onClick={() => onRsvpEvent(evt)}
                      className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-bold transition-colors shrink-0 flex items-center justify-center space-x-1 shadow-2xs"
                    >
                      <span>RSVP ({evt.rsvpCount})</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Direct Inquiry Form */}
          <div className="pt-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
              Message {business.name}
            </h4>
            {isOwnListing ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                This is your listing. Incoming customer and applicant messages appear in your Messages tab.
              </p>
            ) : (
              <form onSubmit={handleSendInquiry} className="flex gap-2">
                <input
                  type="text"
                  value={inquiryMessage}
                  onChange={(e) => setInquiryMessage(e.target.value)}
                  maxLength={1500}
                  placeholder={profile ? `Ask ${business.name} a question…` : `Sign in to message ${business.name}…`}
                  className="flex-1 px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c17] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                />
                <button
                  type="submit"
                  disabled={sending || !inquiryMessage.trim()}
                  className="px-4 py-2.5 bg-[#1d6b47] hover:bg-[#155538] text-white text-xs font-bold rounded-xl flex items-center space-x-1.5 transition-colors shrink-0 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sending ? 'Sending…' : 'Send'}</span>
                </button>
              </form>
            )}
            {inquiryError && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-300 font-medium mt-2">
                {inquiryError}
              </p>
            )}
            {inquirySent && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                <span>Message delivered to {business.name}.</span>
                {business.ownerId && onOpenConversation && (
                  <button
                    type="button"
                    onClick={() => onOpenConversation(business.ownerId!)}
                    className="inline-flex items-center gap-1 font-bold hover:underline"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> Open chat
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
