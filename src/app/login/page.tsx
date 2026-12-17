'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Info,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Moon,
  Search,
  Sparkles,
  Store,
  Sun,
  UserCheck,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { AccountRole } from '@/types/auth';

type Mode = 'signin' | 'signup' | 'recovery';
type AboutAudience = 'employee' | 'employer' | 'community';

const accountOptions: {
  role: Exclude<AccountRole, 'admin'>;
  title: string;
  subtitle: string;
  icon: typeof UserCheck;
}[] = [
  {
    role: 'student',
    title: 'Employee',
    subtitle: 'Find jobs, gigs & share your skills',
    icon: UserCheck,
  },
  {
    role: 'business_owner',
    title: 'Employer',
    subtitle: 'Hire talent, list places & host events',
    icon: Building2,
  },
];

const aboutTabs: Record<
  AboutAudience,
  {
    label: string;
    headline: string;
    summary: string;
    highlights: string[];
  }
> = {
  employee: {
    label: 'For Employees',
    headline: 'Find flexible work, internships, and local opportunities.',
    summary:
      'Create a talent profile, bookmark jobs, apply in seconds, and chat directly with local employers.',
    highlights: [
      'One-click job applications with status tracking',
      'Public skills & portfolio card for local businesses',
      'Real-time direct messaging with hiring managers',
    ],
  },
  employer: {
    label: 'For Employers',
    headline: 'Grow your business and hire dependable local talent.',
    summary:
      'Showcase your shop or service, post openings, host workshops or events, and manage applicants cleanly.',
    highlights: [
      'Photo-rich place & service directory listing',
      'Applicant pipeline review (Pending to Accepted)',
      'Capacity-managed community event RSVPs',
    ],
  },
  community: {
    label: 'For Everyone',
    headline: 'Stay connected with places, people, and neighborhood life.',
    summary:
      'Discover hidden local gems, follow neighbors and makers, and join helpful community discussions.',
    highlights: [
      'Curated local & remote discovery hub',
      'Community board for tips, questions & collaborations',
      'Private member-to-member chats & friend requests',
    ],
  },
};

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Exclude<AccountRole, 'admin'>>('student');
  const [showPassword, setShowPassword] = useState(false);
  const [showAboutPreview, setShowAboutPreview] = useState(false);
  const [aboutTab, setAboutTab] = useState<AboutAudience>('employee');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [darkMode, setDarkMode] = useState<boolean | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    const dark = localStorage.getItem('dapit_theme') === 'dark';
    document.documentElement.classList.toggle('dark', dark);
    const timer = window.setTimeout(() => setDarkMode(dark), 0);
    return () => window.clearTimeout(timer);
  }, []);

  function toggleTheme() {
    const next = !document.documentElement.classList.contains('dark');
    setDarkMode(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('dapit_theme', next ? 'dark' : 'light');
  }

  function startSignupAs(chosenRole: Exclude<AccountRole, 'admin'>) {
    setRole(chosenRole);
    setMode('signup');
    setError('');
    setMessage('');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const supabase = createClient();
      const origin = window.location.origin;
      if (mode === 'signup') {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: name.trim(), role }, emailRedirectTo: `${origin}/auth/callback` },
        });
        if (authError) throw authError;
        if (data.session) router.replace('/');
        else setMessage('Check your inbox to confirm your email. You can sign in after confirming.');
      } else if (mode === 'recovery') {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${origin}/auth/callback?next=/reset-password`,
        });
        if (authError) throw authError;
        setMessage('If an account uses that address, a password reset link is on its way.');
      } else {
        const { data, error: authError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authError) throw authError;
        if (data.session) {
          await fetch('/api/auth/login-history', { method: 'POST', keepalive: true }).catch(() => undefined);
        }
        router.replace('/');
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to complete that request. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const heading =
    mode === 'signup'
      ? 'Create your account'
      : mode === 'recovery'
      ? 'Reset your password'
      : 'Welcome back';

  const activeAbout = aboutTabs[aboutTab];

  return (
    <main className="auth-page min-h-screen overflow-hidden bg-[#f6f8f5] text-[#1b2a22] dark:bg-[#131c17] dark:text-[#ecf3ee]">
      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Link href="/" className="auth-brand group flex items-center rounded-lg py-1" aria-label="Dapit. home">
          <span className="text-3xl font-black leading-none tracking-[-.075em] text-[#1d6b47] transition-transform duration-200 group-hover:scale-[1.02] dark:text-emerald-300">
            Dapit<span className="text-emerald-500">.</span>
          </span>
        </Link>
        <div className="flex items-center gap-2 sm:gap-4">
          <a
            href="#about"
            onClick={() => setShowAboutPreview(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-900/10 bg-white/85 px-3.5 py-2 text-xs font-semibold text-[#1d6b47] shadow-2xs transition hover:bg-white dark:border-white/10 dark:bg-[#1b2720]/85 dark:text-emerald-300 dark:hover:bg-[#1b2720]"
          >
            <Info className="h-3.5 w-3.5" />
            <span>About</span>
          </a>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            className="grid h-9 w-9 place-items-center rounded-full border border-emerald-900/10 bg-white/85 text-slate-600 shadow-2xs transition hover:bg-white dark:border-white/10 dark:bg-[#1b2720]/85 dark:text-emerald-200 dark:hover:bg-[#1b2720]"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <Link
            href="/"
            className="auth-browse-link text-xs sm:text-sm font-semibold text-slate-600 hover:text-emerald-800 dark:text-slate-300"
          >
            Home <ArrowRight className="ml-0.5 inline h-4 w-4 transition-transform duration-200" />
          </Link>
        </div>
      </header>

      <div className="auth-scene relative mx-auto grid max-w-7xl items-center gap-10 px-5 pb-14 pt-4 sm:px-8 lg:grid-cols-[1.08fr_.92fr] lg:gap-16 lg:pb-20 lg:pt-8">
        <div aria-hidden="true" className="auth-glow auth-glow-one" />
        <div aria-hidden="true" className="auth-glow auth-glow-two" />

        <section className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-900/10 bg-[#fcfdfc] px-3 py-1.5 text-xs font-semibold text-emerald-900 shadow-2xs dark:border-white/10 dark:bg-[#1b2720] dark:text-emerald-200">
            <Compass className="h-4 w-4" /> One marketplace, wherever you are
          </div>
          <h1 className="auth-headline-enter mt-5 text-4xl font-semibold leading-[1.05] tracking-[-.045em] sm:text-5xl lg:text-[54px]">
            Find a place.
            <br />
            Find your people.
            <br />
            <span className="auth-highlight">Find what’s next.</span>
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-slate-600 dark:text-slate-300">
            Explore venues and local services, discover events, find work, or connect with independent
            professionals near you or online.
          </p>

          {/* Interactive About Preview directly on Login */}
          <div className="mt-6 rounded-3xl border border-[#e3eae2] bg-[#fcfdfc]/90 p-5 shadow-xs backdrop-blur-sm dark:border-[#2e4036] dark:bg-[#1b2720]/90">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[.12em] text-[#1d6b47] dark:text-emerald-300">
                <Sparkles className="h-3.5 w-3.5" /> About DAPIT
              </span>
              <div className="flex flex-wrap gap-1 rounded-xl bg-[#eef4ee] p-1 dark:bg-[#131c17]">
                {(Object.keys(aboutTabs) as AboutAudience[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setAboutTab(key);
                      setShowAboutPreview(true);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      aboutTab === key
                        ? 'bg-white text-[#1d6b47] shadow-2xs dark:bg-[#223228] dark:text-emerald-200'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {aboutTabs[key].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <h2 className="text-base font-semibold text-[#1b2a22] dark:text-white">
                {activeAbout.headline}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {activeAbout.summary}
              </p>
              <ul className="mt-3 grid gap-1.5 sm:grid-cols-1">
                {activeAbout.highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {showAboutPreview && (
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-white/10">
                <span className="text-slate-500 dark:text-slate-400">
                  Want to learn more?
                </span>
                <a
                  href="#about"
                  className="font-semibold text-[#1d6b47] hover:underline dark:text-emerald-300"
                >
                  Read full overview ↓
                </a>
              </div>
            )}
          </div>

          <p className="mt-5 flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <MapPin className="h-4 w-4 text-emerald-700 dark:text-emerald-300" /> Browse nearby, or explore from
            anywhere.
          </p>
        </section>

        {/* Auth Card */}
        <section className="auth-panel mx-auto w-full max-w-md rounded-[28px] border border-[#e3eae2] bg-[#fcfdfc] p-6 shadow-[0_24px_70px_-42px_rgba(22,60,40,.32)] dark:border-[#2e4036] dark:bg-[#1b2720] sm:p-8">
          <div className="mb-5">
            {mode !== 'signin' && (
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError('');
                  setMessage('');
                }}
                className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-emerald-800 dark:text-slate-400 dark:hover:text-emerald-300"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
              </button>
            )}
            <p className="text-[11px] font-bold uppercase tracking-[.14em] text-[#1d6b47] dark:text-emerald-300">
              DAPIT account
            </p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight">{heading}</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {mode === 'signup'
                ? 'Choose Employee or Employer below to tailor your workspace.'
                : mode === 'recovery'
                ? 'We’ll email you a secure link to choose a new password.'
                : 'Sign in to apply, post, message, and manage your workspace.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <>
                <div>
                  <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-2">
                    I am joining as
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {accountOptions.map((option) => {
                      const Icon = option.icon;
                      const selected = role === option.role;
                      return (
                        <button
                          key={option.role}
                          type="button"
                          onClick={() => setRole(option.role)}
                          aria-pressed={selected}
                          className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition ${
                            selected
                              ? 'border-[#1d6b47] bg-[#eef6f0] ring-2 ring-[#1d6b47]/20 dark:border-emerald-400 dark:bg-emerald-950/60 dark:ring-emerald-400/20'
                              : 'border-slate-200 bg-white hover:border-emerald-700/30 dark:border-slate-700 dark:bg-[#131c17]'
                          }`}
                        >
                          <span
                            className={`grid h-8 w-8 place-items-center rounded-xl ${
                              selected
                                ? 'bg-[#1d6b47] text-white dark:bg-emerald-500 dark:text-[#0d1f16]'
                                : 'bg-slate-100 text-slate-600 dark:bg-[#223228] dark:text-slate-300'
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="mt-2.5 text-sm font-bold text-[#1b2a22] dark:text-white">
                            {option.title}
                          </span>
                          <span className="mt-0.5 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
                            {option.subtitle}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setRole('resident')}
                    aria-pressed={role === 'resident'}
                    className={`mt-2 w-full rounded-xl border px-3 py-2 text-center text-xs font-medium transition ${
                      role === 'resident'
                        ? 'border-[#1d6b47] bg-[#eef6f0] font-semibold text-[#1d6b47] dark:border-emerald-400 dark:bg-emerald-950/60 dark:text-emerald-200'
                        : 'border-dashed border-slate-200 text-slate-500 hover:border-emerald-700/30 hover:text-slate-700 dark:border-slate-700 dark:text-slate-400'
                    }`}
                  >
                    Or join as a Community Member (browse, RSVP & connect)
                  </button>
                </div>

                <label className="block text-sm font-medium">
                  Full name
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                    maxLength={80}
                    autoComplete="name"
                    placeholder="Alex Rivera"
                    className="auth-input mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none ring-emerald-700/20 focus:border-[#1d6b47] focus:ring-4 dark:border-slate-700 dark:bg-[#131c17]"
                  />
                </label>
              </>
            )}

            <label className="block text-sm font-medium">
              Email address
              <input
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                className="auth-input mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none ring-emerald-700/20 focus:border-[#1d6b47] focus:ring-4 dark:border-slate-700 dark:bg-[#131c17]"
              />
            </label>

            {mode !== 'recovery' && (
              <label className="block text-sm font-medium">
                Password
                <div className="relative mt-1.5">
                  <input
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    minLength={8}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    className="auth-input w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-11 text-sm outline-none ring-emerald-700/20 focus:border-[#1d6b47] focus:ring-4 dark:border-slate-700 dark:bg-[#131c17]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {mode === 'signup' && (
                  <span className="mt-1 block text-[11px] text-slate-500">Use at least 8 characters.</span>
                )}
              </label>
            )}

            {error && (
              <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2.5 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                {error}
              </p>
            )}
            {message && (
              <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                {message}
              </p>
            )}

            <button
              disabled={busy}
              className="auth-submit flex w-full items-center justify-center gap-2 rounded-xl bg-[#1d6b47] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#155538] disabled:cursor-wait disabled:opacity-60"
            >
              {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
              {mode === 'signin'
                ? 'Sign in'
                : mode === 'signup'
                ? `Create ${role === 'business_owner' ? 'Employer' : role === 'resident' ? 'Member' : 'Employee'} account`
                : 'Send reset link'}
            </button>
          </form>

          {mode === 'signin' && (
            <div className="mt-5 rounded-2xl border border-emerald-900/10 bg-[#f6f9f6] p-3.5 dark:border-white/10 dark:bg-[#142019]">
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                New to DAPIT? Join as:
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => startSignupAs('student')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-900/15 bg-white px-3 py-2 text-xs font-semibold text-[#1d6b47] hover:bg-emerald-50 dark:border-white/10 dark:bg-[#1b2720] dark:text-emerald-300"
                >
                  <UserCheck className="h-3.5 w-3.5" /> Employee
                </button>
                <button
                  type="button"
                  onClick={() => startSignupAs('business_owner')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-900/15 bg-white px-3 py-2 text-xs font-semibold text-[#1d6b47] hover:bg-emerald-50 dark:border-white/10 dark:bg-[#1b2720] dark:text-emerald-300"
                >
                  <Building2 className="h-3.5 w-3.5" /> Employer
                </button>
              </div>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between text-xs">
            {mode === 'signin' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMode('recovery');
                    setError('');
                    setMessage('');
                  }}
                  className="font-semibold text-emerald-800 hover:underline dark:text-emerald-300"
                >
                  Forgot password?
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError('');
                    setMessage('');
                  }}
                  className="font-semibold text-emerald-800 hover:underline dark:text-emerald-300"
                >
                  Create account
                </button>
              </>
            ) : mode === 'signup' ? (
              <>
                <span className="text-slate-500">Already have an account?</span>
                <button
                  type="button"
                  onClick={() => setMode('signin')}
                  className="font-semibold text-emerald-800 hover:underline dark:text-emerald-300"
                >
                  Sign in
                </button>
              </>
            ) : (
              <span className="text-slate-500">
                No account?{' '}
                <button
                  type="button"
                  onClick={() => setMode('signup')}
                  className="font-semibold text-emerald-800 hover:underline dark:text-emerald-300"
                >
                  Create one
                </button>
              </span>
            )}
          </div>
          <p className="mt-5 border-t border-slate-100 pt-4 text-center text-[11px] leading-5 text-slate-400 dark:border-slate-700">
            By continuing, you agree to use DAPIT respectfully and provide accurate account information.
          </p>
        </section>
      </div>

      <section
        id="about"
        className="auth-lower-section border-t border-emerald-950/5 bg-white/75 px-5 py-16 dark:border-white/5 dark:bg-[#17221b]/75 sm:px-8 sm:py-20"
      >
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[.16em] text-emerald-700 dark:text-emerald-300">
              About DAPIT
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              Your next opportunity can start close to home.
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-600 dark:text-slate-300">
              DAPIT brings local discovery and professional connection together—connecting Employees,
              Employers, and neighbors in one welcoming community marketplace.
            </p>
          </div>
          <div className="mt-9 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                icon: Store,
                title: 'Find places and services',
                text: 'Explore local shops, venues, and people ready to help.',
              },
              {
                icon: Search,
                title: 'Discover things to do',
                text: 'Browse community events and make plans nearby.',
              },
              {
                icon: BriefcaseBusiness,
                title: 'Build your next step',
                text: 'Find jobs, flexible projects, or your next collaborator.',
              },
              {
                icon: MessageCircle,
                title: 'Connect directly',
                text: 'Share skills, meet professionals, and message members in real time.',
              },
            ].map(({ icon: Icon, title, text }) => (
              <article
                key={title}
                className="auth-lower-card rounded-2xl border border-emerald-950/10 bg-[#fcfdfc] p-5 shadow-xs dark:border-white/10 dark:bg-[#1b2720]"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{text}</p>
              </article>
            ))}
          </div>
          <div className="mt-6 flex flex-col gap-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-white to-amber-50/70 p-6 dark:from-emerald-950/40 dark:via-[#1b2720] dark:to-amber-950/20 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <h3 className="text-lg font-semibold">Make your next move with DAPIT.</h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Create a free Employee or Employer account to post, apply, RSVP, and start conversations.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  startSignupAs('student');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1d6b47] px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#155538]"
              >
                Join as Employee <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  startSignupAs('business_owner');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#1d6b47]/25 bg-white px-4 py-2.5 text-sm font-bold text-[#1d6b47] hover:bg-emerald-50 dark:border-emerald-400/30 dark:bg-[#131c17] dark:text-emerald-300"
              >
                Join as Employer
              </button>
            </div>
          </div>
        </div>
      </section>

      <section
        id="help"
        className="auth-lower-section mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[1.2fr_.8fr] lg:py-20"
      >
        <div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-emerald-700 dark:text-emerald-300">
            Help center
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight">Good to know</h2>
          <div className="mt-6 divide-y divide-emerald-950/10 dark:divide-white/10">
            <details className="auth-faq py-4">
              <summary className="cursor-pointer font-semibold">
                Should I choose Employee or Employer?
              </summary>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
                Choose <strong>Employee</strong> if you are looking for jobs, internships, gigs, or want
                to showcase your skills. Choose <strong>Employer</strong> if you run a business, list a
                place/service, host events, or hire talent.
              </p>
            </details>
            <details className="auth-faq py-4">
              <summary className="cursor-pointer font-semibold">How do I add my business or service?</summary>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
                Create an Employer account, open the marketplace, choose Create, then select Add a place
                or service. You can add your listing details and photos there.
              </p>
            </details>
            <details className="auth-faq py-4">
              <summary className="cursor-pointer font-semibold">How do messages and applications work?</summary>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
                Sign in to message DAPIT members in real time or apply to opportunities. Your
                conversations and applications are available from the navigation and your dashboard.
              </p>
            </details>
            <details className="auth-faq py-4">
              <summary className="cursor-pointer font-semibold">What profile information can people see?</summary>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
                Members can see public professional details such as your name, role, location, bio, and
                avatar. Your account email is not shown in the public member directory.
              </p>
            </details>
            <details className="auth-faq py-4">
              <summary className="cursor-pointer font-semibold">I can’t sign in. What should I try?</summary>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
                Check that your email is confirmed and use Forgot password? to request a reset link. If you
                just created an account, check your inbox for the confirmation email.
              </p>
            </details>
          </div>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:underline dark:text-emerald-300"
          >
            Visit the marketplace <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <aside
          id="settings"
          className="h-fit rounded-3xl border border-emerald-950/10 bg-[#fcfdfc] p-6 shadow-xs dark:border-white/10 dark:bg-[#1b2720]"
        >
          <p className="text-xs font-bold uppercase tracking-[.16em] text-emerald-700 dark:text-emerald-300">
            Settings
          </p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight">Make DAPIT comfortable for you.</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
            Your display choice is saved on this device and shared across DAPIT pages.
          </p>
          <div className="mt-6 flex items-center justify-between gap-3 rounded-2xl border border-slate-100 p-4 dark:border-slate-700">
            <div>
              <p className="text-sm font-semibold">Appearance</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Choose a soft light or dark look
              </p>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={darkMode === true}
              className="inline-flex min-w-24 items-center justify-center gap-2 rounded-xl border border-emerald-900/15 px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50 dark:border-white/15 dark:text-emerald-200 dark:hover:bg-white/5"
            >
              {darkMode ? (
                <>
                  <Sun className="h-4 w-4" /> Light
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4" /> Dark
                </>
              )}
            </button>
          </div>
          <p className="mt-4 text-xs leading-5 text-slate-500 dark:text-slate-400">
            DAPIT also respects your device’s reduced-motion preference.
          </p>
        </aside>
      </section>

      <footer className="border-t border-emerald-950/10 px-5 py-7 dark:border-white/10 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>© DAPIT · Discover nearby. Connect anywhere.</p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2 font-semibold">
            <a href="#about" className="hover:text-emerald-800 dark:hover:text-emerald-300">
              About
            </a>
            <a href="#help" className="hover:text-emerald-800 dark:hover:text-emerald-300">
              Help
            </a>
            <a href="#settings" className="hover:text-emerald-800 dark:hover:text-emerald-300">
              Settings
            </a>
            <Link href="/" className="hover:text-emerald-800 dark:hover:text-emerald-300">
              Marketplace
            </Link>
          </nav>
        </div>
      </footer>
    </main>
  );
}
