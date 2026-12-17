'use client';

import React from 'react';
import type { Job } from '@/types';
import { ArrowRight, Bookmark, BriefcaseBusiness, CheckCircle2, Clock3, MapPin } from 'lucide-react';

interface JobCardProps {
  job: Job;
  hasApplied: boolean;
  saved?: boolean;
  onToggleSaved?: (job: Job) => void;
  onApply: (job: Job) => void;
  onSelectBusiness?: (businessId: string) => void;
}

export const JobCard: React.FC<JobCardProps> = ({ job, hasApplied, saved = false, onToggleSaved, onApply, onSelectBusiness }) => {
  const image = job.businessLogo || 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=85';

  return <article className="ui-card group flex h-full min-w-0 flex-col overflow-hidden rounded-[22px] border border-[#e8ece7] bg-white shadow-sm dark:border-white/10 dark:bg-[#1b2821]">
    <div className="relative aspect-[1.55/1] overflow-hidden bg-slate-100 dark:bg-[#142019]">
      <img src={image} alt={`${job.businessName} workplace`} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
      <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/70 bg-white/95 px-2.5 py-1 text-[10px] font-semibold text-slate-700 shadow-sm backdrop-blur dark:border-white/10 dark:bg-[#18241d]/90 dark:text-slate-200"><BriefcaseBusiness className="h-3 w-3 text-emerald-700 dark:text-emerald-300" /> {job.workplaceType}</span>
      <button type="button" onClick={() => onToggleSaved?.(job)} aria-pressed={saved} aria-label={saved ? `Remove ${job.title} from saved jobs` : `Save ${job.title}`} title={saved ? 'Saved' : 'Save for later'} className={`absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/95 shadow-sm backdrop-blur transition hover:scale-105 dark:bg-[#18241d]/90 ${saved ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-600 dark:text-slate-200'}`}><Bookmark className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} /></button>
      {job.salaryRange && <span className="absolute bottom-3 left-3 rounded-lg bg-white/95 px-2.5 py-1.5 text-xs font-bold text-[#174d37] shadow-sm backdrop-blur dark:bg-[#18241d]/90 dark:text-emerald-200">{job.salaryRange}</span>}
    </div>
    <div className="flex flex-1 flex-col p-4">
      <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400"><button type="button" onClick={() => onSelectBusiness?.(job.businessId)} className="truncate hover:text-emerald-800 hover:underline dark:hover:text-emerald-300">{job.businessName}</button><CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" /><span className="ml-auto inline-flex shrink-0 items-center gap-1"><Clock3 className="h-3 w-3" />{job.postedAt}</span></div>
      <button type="button" onClick={() => { if (!hasApplied) onApply(job); }} disabled={hasApplied} className="mt-1.5 line-clamp-2 min-h-12 text-left text-base font-semibold leading-6 tracking-tight text-slate-900 hover:text-emerald-800 disabled:cursor-default dark:text-white dark:hover:text-emerald-300">{job.title}</button>
      <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{job.neighborhood} · {job.jobType}</span></p>
      <p className="mt-3 line-clamp-2 text-xs leading-5 text-slate-600 dark:text-slate-300">{job.description}</p>
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-700">
        <span className="min-w-0 truncate text-[11px] text-slate-500 dark:text-slate-400">{job.applicantsCount} {job.applicantsCount === 1 ? 'person applied' : 'people applied'}</span>
        <button type="button" onClick={() => onApply(job)} disabled={hasApplied} className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition ${hasApplied ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200' : 'bg-[#17613f] text-white hover:bg-[#104d32]'}`}>{hasApplied ? 'Applied' : 'View & apply'}{!hasApplied && <ArrowRight className="h-3.5 w-3.5" />}</button>
      </div>
    </div>
  </article>;
};
