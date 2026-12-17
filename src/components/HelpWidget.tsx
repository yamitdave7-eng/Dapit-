'use client';

import { useState, type FormEvent } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { CircleHelp, Star, X } from 'lucide-react';

const helpTopics = [
  { title: 'Find something', text: 'Use the search bar or Explore, then open Places, Events, Work, or Talent to narrow down what you need.' },
  { title: 'Join DAPIT', text: 'Create a free customer or community account to browse, connect, and take part. You can also use the same account to list a business or service.' },
  { title: 'Create a listing', text: 'Choose Create, then Add a place or service. Listings are free; optional ad placements are demo only.' },
  { title: 'Apply or RSVP', text: 'Open a job or event card and choose Apply or RSVP. Your activity appears in your dashboard.' },
  { title: 'Message someone', text: 'Open Messages, search for a member, choose their name, and type in the message box. Press Enter to send or Shift+Enter for a new line.' },
  { title: 'Need more help?', text: 'Use Give feedback to report a confusing step or suggest an improvement. An administrator can review your note.' },
];

export function HelpWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function sendFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating, message }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not send feedback.');
      setMessage('');
      setNotice('Thanks! Your review was sent to the DAPIT team.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not send feedback.');
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button type="button" onClick={() => { setOpen(true); setFeedbackOpen(false); }} aria-label="Open DAPIT help" className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#17613f] px-4 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-[#104d32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">
      <CircleHelp className="h-5 w-5" /><span>Help</span>
    </button>
    {open && <div className="fixed inset-0 z-[70] flex items-end justify-end bg-black/30 p-3 sm:items-center sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="help-title" className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-3xl border border-emerald-900/10 bg-white p-5 text-[#17251d] shadow-2xl dark:border-white/10 dark:bg-[#1b2821] dark:text-[#edf4ef] sm:p-6">
        <header className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">DAPIT support</p><h2 id="help-title" className="mt-1 text-xl font-semibold">{feedbackOpen ? 'Review the app' : 'What would you like to do?'}</h2></div><button type="button" onClick={() => setOpen(false)} aria-label="Close help" className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"><X className="h-5 w-5" /></button></header>
        {feedbackOpen ? <form onSubmit={sendFeedback} className="mt-5 space-y-4">
          <div><p className="text-sm font-medium">How was your experience?</p><div className="mt-2 flex gap-1" role="radiogroup" aria-label="App rating">{[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" role="radio" aria-checked={rating === value} aria-label={`${value} out of 5 stars`} onClick={() => setRating(value)} className="rounded-lg p-1.5 focus-visible:outline-2 focus-visible:outline-emerald-700"><Star className={`h-7 w-7 ${value <= rating ? 'fill-amber-400 text-amber-500' : 'text-slate-300 dark:text-slate-600'}`} /></button>)}</div></div>
          <label className="block text-sm font-medium">What should we know?<textarea value={message} onChange={(event) => setMessage(event.target.value.slice(0, 1500))} maxLength={1500} rows={4} placeholder="Tell us what worked or what felt confusing…" className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm !text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-[#142019] dark:!text-white" /></label>
          {notice && <p role="status" className="text-sm text-emerald-800 dark:text-emerald-300">{notice}</p>}
          <div className="flex items-center justify-between gap-3"><button type="button" onClick={() => { setFeedbackOpen(false); setNotice(''); }} className="text-sm font-semibold text-slate-600 dark:text-slate-300">Back to help</button><button disabled={busy} className="rounded-xl bg-[#17613f] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{busy ? 'Sending…' : 'Send review'}</button></div>
          <p className="text-xs text-slate-500 dark:text-slate-400">You need to be signed in to send a review. <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="font-semibold text-emerald-800 underline dark:text-emerald-300">Sign in</Link></p>
        </form> : <>
          <div className="mt-5 space-y-3">{helpTopics.map((topic) => <article key={topic.title} className="rounded-2xl bg-emerald-50/70 p-3.5 dark:bg-emerald-950/30"><h3 className="text-sm font-semibold">{topic.title}</h3><p className="mt-1 text-sm leading-5 text-slate-600 dark:text-slate-300">{topic.text}</p></article>)}</div>
          <button type="button" onClick={() => { setFeedbackOpen(true); setNotice(''); }} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-800/20 px-4 py-3 text-sm font-bold text-emerald-900 hover:bg-emerald-50 dark:text-emerald-200 dark:hover:bg-white/5"><Star className="h-4 w-4" /> Give feedback or review the app</button>
        </>}
      </section>
    </div>}
  </>;
}
