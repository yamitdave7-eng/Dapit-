'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { AccountProfile } from '@/types/auth';
import type { PublicMember } from '@/types';
import type { ActiveTab, Application, Business, CommunityPost, Event, Job, TalentProfile } from '@/types';
import { Navbar } from '@/components/Navbar';
import { MarketplaceDiscovery } from '@/components/MarketplaceDiscovery';
import { LocalLensSection } from '@/components/LocalLensSection';
import { EventsSection } from '@/components/EventsSection';
import { JobCard } from '@/components/JobCard';
import { ApplyModal } from '@/components/ApplyModal';
import { TalentCard } from '@/components/TalentCard';
import { CommunityFeed } from '@/components/CommunityFeed';
import { DashboardView } from '@/components/DashboardView';
import { MyBusinessesView } from '@/components/MyBusinessesView';
import { EditProfileModal } from '@/components/modals/EditProfileModal';
import { BusinessModal } from '@/components/BusinessModal';
import { RegisterBusinessModal } from '@/components/modals/RegisterBusinessModal';
import { PostJobModal } from '@/components/modals/PostJobModal';
import { HostEventModal } from '@/components/modals/HostEventModal';
import { CreatePostModal } from '@/components/modals/CreatePostModal';
import { JoinTalentModal } from '@/components/modals/JoinTalentModal';
import { EditBusinessModal } from '@/components/modals/EditBusinessModal';
import { BusinessAdsModal } from '@/components/modals/BusinessAdsModal';
import { PeopleDirectory } from '@/components/PeopleDirectory';
import { MessagesView } from '@/components/MessagesView';
import { MessageNotifications } from '@/components/MessageNotifications';
import { MapPin, Search, UsersRound, X } from 'lucide-react';

type CreateType = 'business' | 'event' | 'job' | 'post' | 'talent';

export default function Home() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ActiveTab>('all');
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [darkMode, setDarkMode] = useState(false);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [myBusinesses, setMyBusinesses] = useState<Business[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [savedJobIds, setSavedJobIds] = useState<string[]>([]);
  const [jobsTabSaved, setJobsTabSaved] = useState(false);
  const [communityPosts, setCommunityPosts] = useState<CommunityPost[]>([]);
  const [talent, setTalent] = useState<TalentProfile[]>([]);
  const [people, setPeople] = useState<PublicMember[]>([]);
  const [messageRecipientId, setMessageRecipientId] = useState('');
  const [selectedBusiness, setSelectedBusiness] = useState<Business | null>(null);
  const [businessToEdit, setBusinessToEdit] = useState<Business | null>(null);
  const [businessAds, setBusinessAds] = useState<Business | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [createModal, setCreateModal] = useState<CreateType | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [unreadMessageCount, setUnreadMessageCount] = useState(0);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [me, biz, evt, job, app, posts, talentResult, peopleResult] = await Promise.all([
        fetch('/api/auth/me').then((r) => r.json()), fetch('/api/businesses').then((r) => r.json()),
        fetch('/api/events').then((r) => r.json()), fetch('/api/jobs').then((r) => r.json()),
        fetch('/api/applications').then((r) => r.json()), fetch('/api/community').then((r) => r.json()),
        fetch('/api/talent').then((r) => r.json()), fetch('/api/people').then((r) => r.json()),
      ]);
      setProfile(me.success ? me.data : null);
      if (biz.success) setBusinesses(biz.data);
      if (me.success && ['student', 'business_owner', 'resident', 'admin'].includes(me.data?.role)) {
        const owned = await fetch('/api/businesses?mine=true').then((response) => response.json());
        if (owned.success) setMyBusinesses(owned.data);
      }
      else setMyBusinesses([]);
      if (evt.success) setEvents(evt.data);
      if (job.success) setJobs(job.data);
      if (app.success) setApplications(app.data);
      if (posts.success) setCommunityPosts(posts.data);
      if (talentResult.success) setTalent(talentResult.data);
      if (peopleResult.success) setPeople(peopleResult.data);
    } catch (error) { console.error('Could not load DAPIT marketplace', error); setNotice('Some marketplace data could not be loaded. Refresh the page to try again.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    const dark = localStorage.getItem('dapit_theme') === 'dark';
    const savedTimer = window.setTimeout(() => {
      try {
        const saved = JSON.parse(localStorage.getItem('dapit_saved_jobs') || '[]');
        if (Array.isArray(saved) && saved.every((id) => typeof id === 'string')) setSavedJobIds(saved);
      } catch { setSavedJobIds([]); }
    }, 0);
    document.documentElement.classList.toggle('dark', dark);
    const themeTimer = window.setTimeout(() => { setDarkMode(dark); void fetchData(); }, 0);
    return () => { window.clearTimeout(themeTimer); window.clearTimeout(savedTimer); };
  }, [fetchData]);

  const switchTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('dapit_theme', next ? 'dark' : 'light');
  };
  const openCreate = (type: CreateType) => {
    if (!profile) { router.push('/login?next=/'); return; }
    if ((type === 'job' || (type === 'event' && profile.role === 'business_owner')) && profile.role !== 'admin' && myBusinesses.length === 0) {
      setNotice('Add your place or service first, then you can connect jobs and events to it.');
      setCreateModal('business');
      return;
    }
    setCreateModal(type);
  };
  const handleRsvp = async (event: Event) => {
    if (!profile) { router.push('/login?next=/'); return; }
    try {
      const response = await fetch(`/api/events/${event.id}/rsvp`, { method: 'POST' });
      const result = await response.json();
      if (!response.ok || !result.success) { setNotice(result.error || 'Could not update RSVP.'); return; }
      setNotice(result.data?.attendees?.includes(profile.id) ? `You’re going to ${event.title}.` : `Your RSVP for ${event.title} was removed.`);
      await fetchData();
    } catch { setNotice('Could not connect. Please try again.'); }
  };
  const handleDeleteEvent = async (event: Event) => {
    const response = await fetch(`/api/events/${event.id}`, { method: 'DELETE' });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.error || 'Could not remove this event.');
    setEvents((items) => items.filter((item) => item.id !== event.id));
    setNotice('Event removed. Its registrations and check-ins were cleared.');
  };
  const updateStatus = async (id: string, status: Application['status']) => {
    const response = await fetch('/api/applications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, status }) });
    const result = await response.json();
    if (response.ok && result.success) { setApplications((items) => items.map((item) => item.id === id ? result.data : item)); setNotice('Application status updated.'); }
    else setNotice(result.error || 'Could not update application.');
  };
  const handleSignOut = async () => { await fetch('/api/auth/logout', { method: 'POST' }); setProfile(null); window.location.reload(); };
  const handleProfileSaved = (updated: AccountProfile) => {
    setProfile(updated);
    setPeople((items) => items.map((person) => person.id === updated.id ? {
      ...person,
      display_name: updated.display_name,
      role: updated.role,
      location: updated.location,
      bio: updated.bio,
      avatar_url: updated.avatar_url,
    } : person));
    setCommunityPosts((items) => items.map((post) => post.authorId === updated.id ? {
      ...post,
      authorName: updated.display_name,
      authorRole: updated.role,
      authorAvatar: updated.avatar_url || '',
    } : post));
    setTalent((items) => items.map((item) => item.userId === updated.id ? {
      ...item,
      name: updated.display_name,
      avatar: updated.avatar_url || '',
    } : item));
    setApplications((items) => items.map((item) => item.applicantUserId === updated.id ? {
      ...item,
      applicantName: updated.display_name,
      applicantRole: updated.role,
    } : item));
  };
  const selectBusinessById = (id: string) => { const item = businesses.find((business) => business.id === id); if (item) setSelectedBusiness(item); else switchTab('businesses'); };
  const matchesSearch = <T,>(item: T) => !searchQuery.trim() || JSON.stringify(item).toLowerCase().includes(searchQuery.trim().toLowerCase());
  const filteredBusinesses = businesses.filter(matchesSearch);
  const filteredMyBusinesses = myBusinesses.filter(matchesSearch);
  const canManageBusinesses = ['student', 'business_owner', 'resident', 'admin'].includes(profile?.role || '');
  const filteredEvents = events.filter(matchesSearch);
  const filteredJobs = jobs.filter(matchesSearch);
  const filteredTalent = talent.filter(matchesSearch);
  const filteredPeople = people.filter(matchesSearch);
  const hasApplied = (job: Job) => applications.some((app) => app.jobId === job.id && app.applicantEmail.toLowerCase() === (profile?.email || '').toLowerCase());
  const toggleSavedJob = (job: Job) => setSavedJobIds((ids) => {
    const next = ids.includes(job.id) ? ids.filter((id) => id !== job.id) : [...ids, job.id];
    localStorage.setItem('dapit_saved_jobs', JSON.stringify(next));
    return next;
  });
  const messageTalent = (person: TalentProfile) => {
    if (!profile) { router.push('/login?next=/'); return; }
    if (!person.userId || person.userId === profile.id) return;
    setMessageRecipientId(person.userId);
    switchTab('messages');
  };

  return <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] transition-colors">
    <Navbar activeTab={activeTab} setActiveTab={switchTab} profile={profile} onSignOut={handleSignOut} onEditProfile={() => setEditingProfile(true)} onOpenCreate={openCreate} darkMode={darkMode} toggleDarkMode={toggleDarkMode} searchQuery={searchQuery} setSearchQuery={setSearchQuery} unreadMessageCount={unreadMessageCount} />
    <MessageNotifications profile={profile} people={people} onUnreadCountChange={setUnreadMessageCount} onOpenMessage={(senderId) => { setMessageRecipientId(senderId); switchTab('messages'); }} />
    {notice && <div role="status" aria-live="polite" className="fixed right-4 top-20 z-[60] flex max-w-md items-start gap-3 rounded-2xl border border-emerald-900/10 bg-[#fcfdfc] px-4 py-3 text-sm shadow-xl dark:border-white/10 dark:bg-[#1b2720]"><span className="flex-1">{notice}</span><button type="button" onClick={() => setNotice('')} aria-label="Dismiss message" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"><X className="h-4 w-4" /></button></div>}
    <main className={`mx-auto grid max-w-[1440px] gap-6 px-4 py-6 sm:px-6 lg:px-8 ${activeTab === 'all' ? 'grid-cols-1' : 'lg:grid-cols-[minmax(0,1fr)_300px]'}`}>
      <section className="min-w-0 space-y-6">
        {loading && !businesses.length && (
          <div className="flex items-center justify-between rounded-2xl border border-[#e5ebe4] bg-[#fcfdfc] px-5 py-3.5 shadow-2xs dark:border-white/10 dark:bg-[#1b2720]" role="status" aria-live="polite">
            <div className="flex items-center gap-3">
              <span className="text-xl font-black tracking-[-.07em] text-[#1d6b47] dark:text-emerald-300">Dapit<span className="text-emerald-500">.</span></span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-300">Loading places, work & community…</span>
            </div>
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          </div>
        )}
        {activeTab === 'all' && <>
          <MarketplaceDiscovery businesses={filteredBusinesses} searchQuery={searchQuery} setSearchQuery={setSearchQuery} setActiveTab={switchTab} onSelectBusiness={setSelectedBusiness} onOpenCreate={() => openCreate('business')} isSignedIn={Boolean(profile)} accountRole={profile?.role ?? null} />
          {searchQuery.trim() && <section className="space-y-4" aria-live="polite">
            <header className="flex items-center justify-between"><div><h2 className="text-lg font-semibold">People matching “{searchQuery.trim()}”</h2><p className="text-sm text-slate-500">Search names, roles, locations, skills, and bios.</p></div><button onClick={() => switchTab('talent')} className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">People & skills</button></header>
            {profile ? <PeopleDirectory people={filteredPeople} onChange={(updated) => setPeople((items) => items.map((item) => item.id === updated.id ? updated : item))} emptyMessage="No members match this search. Try a name, role, location, or skill." /> : filteredTalent.length ? <div className="grid gap-4 md:grid-cols-2">{filteredTalent.map((person) => <TalentCard key={person.id} talent={person} onMessage={messageTalent} />)}</div> : <div className="rounded-2xl border border-emerald-900/10 bg-[#fcfdfc] p-5 text-sm text-slate-600 dark:bg-[#1b2720] dark:text-slate-300">Sign in to search member profiles. Public professional profiles matching your search will appear here when available. <button onClick={() => switchTab('talent')} className="ml-1 font-semibold text-emerald-800 underline dark:text-emerald-300">Browse People & Skills</button></div>}
          </section>}
          <section className="space-y-4"><header className="flex items-center justify-between"><div><p className="text-[11px] font-bold uppercase tracking-[.14em] text-emerald-800 dark:text-emerald-300">Work that fits</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">Fresh opportunities</h2></div><button onClick={() => switchTab('jobs')} className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">Explore all</button></header>{filteredJobs.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{filteredJobs.slice(0, 3).map((job) => <JobCard key={job.id} job={job} hasApplied={hasApplied(job)} saved={savedJobIds.includes(job.id)} onToggleSaved={toggleSavedJob} onApply={(item) => profile ? setSelectedJob(item) : router.push('/login?next=/')} onSelectBusiness={selectBusinessById} />)}</div> : <div className="rounded-2xl border border-dashed border-emerald-900/15 bg-[#fcfdfc] p-6 text-sm text-slate-500 dark:bg-[#1b2720]">No matching opportunities right now. Try another search or check back soon.</div>}</section>
          <section className="space-y-3"><header className="flex items-center justify-between"><h2 className="text-lg font-semibold">Nearby and upcoming</h2><button onClick={() => switchTab('events')} className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">See events</button></header><EventsSection events={filteredEvents.slice(0, 3)} userId={profile?.id || ''} onRsvp={handleRsvp} onSelectBusiness={selectBusinessById} onOpenHostEvent={() => openCreate('event')} onDeleteEvent={handleDeleteEvent} /></section>
          <CommunityFeed posts={communityPosts.slice(0, 3)} profile={profile} people={people} onOpenCreatePost={() => openCreate('post')} onPostLiked={(post) => setCommunityPosts((items) => items.map((item) => item.id === post.id ? post : item))} />
        </>}
        {activeTab === 'businesses' && <LocalLensSection businesses={filteredBusinesses} onSelectBusiness={setSelectedBusiness} onOpenRegister={() => openCreate('business')} />}
        {activeTab === 'events' && <EventsSection events={filteredEvents} userId={profile?.id || ''} onRsvp={handleRsvp} onSelectBusiness={selectBusinessById} onOpenHostEvent={() => openCreate('event')} onDeleteEvent={handleDeleteEvent} />}
        {activeTab === 'jobs' && <section className="space-y-5"><div className="rounded-[24px] border border-emerald-900/10 bg-[#fcfdfc] p-6 dark:bg-[#1b2720]"><p className="text-[11px] font-bold uppercase tracking-[.14em] text-emerald-800 dark:text-emerald-300">Find your next</p><h1 className="mt-1 text-3xl font-semibold tracking-tight">Work & projects</h1><p className="mt-1 text-sm text-slate-500">Local roles, contract projects, internships and remote opportunities.</p><button onClick={() => setJobsTabSaved((value) => !value)} aria-pressed={jobsTabSaved} className="mt-4 rounded-full border border-emerald-900/15 px-3.5 py-2 text-xs font-semibold hover:bg-emerald-50 dark:border-white/15 dark:hover:bg-white/5">{jobsTabSaved ? `Saved opportunities (${filteredJobs.filter((job) => savedJobIds.includes(job.id)).length}) · Show all` : `Saved jobs (${savedJobIds.length})`}</button></div>{(jobsTabSaved ? filteredJobs.filter((job) => savedJobIds.includes(job.id)) : filteredJobs).length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{(jobsTabSaved ? filteredJobs.filter((job) => savedJobIds.includes(job.id)) : filteredJobs).map((job) => <JobCard key={job.id} job={job} hasApplied={hasApplied(job)} saved={savedJobIds.includes(job.id)} onToggleSaved={toggleSavedJob} onApply={(item) => profile ? setSelectedJob(item) : router.push('/login?next=/')} onSelectBusiness={selectBusinessById} />)}</div> : <p className="rounded-2xl border border-dashed border-emerald-900/15 bg-[#fcfdfc] p-8 text-center text-sm text-slate-500 dark:bg-[#1b2720]">{jobsTabSaved ? 'No saved jobs match this search yet.' : 'No matching opportunities right now. Try another search or check back soon.'}</p>}</section>}
        {activeTab === 'talent' && <section className="space-y-4"><div className="flex items-center justify-between rounded-2xl border border-emerald-900/10 bg-[#fcfdfc] p-5 dark:bg-[#1b2720]"><div><h1 className="text-2xl font-semibold">People & skills</h1><p className="mt-1 text-sm text-slate-500">Find independent professionals or share what you do.</p></div><button onClick={() => openCreate('talent')} className="rounded-xl bg-[#1d6b47] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#155538]">Join directory</button></div><PeopleDirectory people={filteredPeople} onChange={(updated) => setPeople((items) => items.map((item) => item.id === updated.id ? updated : item))} emptyMessage={searchQuery.trim() ? 'No members match this search. Try a name, role, location, or skill.' : undefined} /><div className="grid gap-4 md:grid-cols-2">{filteredTalent.map((person) => <TalentCard key={person.id} talent={person} onMessage={messageTalent} />)}</div></section>}
        {activeTab === 'messages' && <MessagesView profile={profile} people={people} onPeopleChange={(updated) => setPeople((items) => items.map((item) => item.id === updated.id ? updated : item))} startConversationWith={messageRecipientId} onSelectPeer={setMessageRecipientId} />}
        {activeTab === 'community' && <CommunityFeed posts={communityPosts} profile={profile} people={people} onOpenCreatePost={() => openCreate('post')} onPostLiked={(post) => setCommunityPosts((items) => items.map((item) => item.id === post.id ? post : item))} />}
        {activeTab === 'my-businesses' && (profile && canManageBusinesses ? <MyBusinessesView businesses={filteredMyBusinesses} onAdd={() => openCreate('business')} onEdit={setBusinessToEdit} onManageAds={setBusinessAds} /> : <div className="rounded-2xl bg-[#fcfdfc] p-8 text-center dark:bg-[#1b2720]"><h1 className="text-xl font-semibold">Sign in to manage your listings</h1><Link className="mt-4 inline-block rounded-xl bg-[#1d6b47] px-4 py-2 text-sm font-semibold text-white" href="/login">Sign in</Link></div>)}
        {activeTab === 'dashboard' && (profile ? <DashboardView profile={profile} applications={applications} businesses={canManageBusinesses ? filteredMyBusinesses : filteredBusinesses} events={filteredEvents} jobs={filteredJobs} savedJobCount={savedJobIds.length} onViewSavedJobs={() => { setJobsTabSaved(true); switchTab('jobs'); }} onUpdateAppStatus={updateStatus} onOpenCreate={openCreate} onEditBusiness={setBusinessToEdit} onManageAds={setBusinessAds} /> : <div className="rounded-2xl bg-[#fcfdfc] p-8 text-center dark:bg-[#1b2720]"><h1 className="text-xl font-semibold">Sign in to view your dashboard</h1><Link className="mt-4 inline-block rounded-xl bg-[#1d6b47] px-4 py-2 text-sm font-semibold text-white" href="/login">Sign in</Link></div>)}
      </section>
      {activeTab !== 'all' && <aside className="hidden space-y-4 lg:block"><div className="rounded-2xl border border-emerald-900/10 bg-[#fcfdfc] p-5 dark:bg-[#1b2720]"><div className="flex items-center gap-2 text-sm font-semibold"><MapPin className="h-4 w-4 text-emerald-700" /> Browse nearby or anywhere</div><p className="mt-2 text-xs leading-5 text-slate-500">Search venues, services, events, work, or people. Listings can be local, hybrid, or remote.</p><div className="relative mt-4"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search DAPIT" className="site-search w-full rounded-xl border py-2 pl-9 pr-3 text-sm outline-none" /></div></div><div className="rounded-2xl border border-emerald-900/10 bg-[#fcfdfc] p-5 dark:bg-[#1b2720]"><h2 className="font-semibold">One place to find your next</h2><p className="mt-2 text-sm leading-6 text-slate-500">Venue. Service. Opportunity. Collaborator. DAPIT brings the local marketplace and professional network together.</p><button onClick={() => openCreate('business')} className="mt-4 w-full rounded-xl border border-emerald-900/15 px-3 py-2.5 text-sm font-semibold text-emerald-900 hover:bg-emerald-50 dark:text-emerald-200">Add a listing</button></div><Link href="/login" className="block rounded-2xl border border-emerald-900/10 bg-emerald-50 p-5 text-sm font-semibold text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"><UsersRound className="mb-2 h-5 w-5" />{profile ? `Signed in as ${profile.display_name}` : 'Join the DAPIT marketplace'}</Link></aside>}
    </main>
    <BusinessModal key={selectedBusiness?.id || 'none'} business={selectedBusiness} profile={profile} onClose={() => setSelectedBusiness(null)} jobs={jobs} events={events} onApplyJob={(job) => profile ? setSelectedJob(job) : router.push('/login?next=/')} onRsvpEvent={handleRsvp} onOpenConversation={(ownerId) => { setMessageRecipientId(ownerId); setSelectedBusiness(null); switchTab('messages'); }} />
    {editingProfile && profile && <EditProfileModal profile={profile} onClose={() => setEditingProfile(false)} onSaved={handleProfileSaved} />}
    {businessToEdit && <EditBusinessModal business={businessToEdit} onClose={() => setBusinessToEdit(null)} onSaved={(updated) => { setBusinesses((items) => items.map((item) => item.id === updated.id ? updated : item)); setMyBusinesses((items) => items.map((item) => item.id === updated.id ? updated : item)); }} />}
    {businessAds && <BusinessAdsModal business={businessAds} onClose={() => setBusinessAds(null)} onActivated={(plan, expiresAt) => {
      const updated = (business: Business) => ({ ...business, adPlacement: plan, adPlacementExpiresAt: expiresAt });
      setBusinessAds((current) => current ? updated(current) : current);
      setBusinesses((items) => items.map((item) => item.id === businessAds.id ? updated(item) : item));
      setMyBusinesses((items) => items.map((item) => item.id === businessAds.id ? updated(item) : item));
    }} />}
    <ApplyModal key={selectedJob?.id || 'none'} job={selectedJob} profile={profile} onClose={() => setSelectedJob(null)} onSuccess={(application) => setApplications((items) => [application, ...items])} />
    {createModal === 'business' && <RegisterBusinessModal onClose={() => setCreateModal(null)} onSuccess={(item) => { setBusinesses((items) => [item, ...items]); setMyBusinesses((items) => [item, ...items]); setSelectedBusiness(item); }} />}
    {createModal === 'job' && <PostJobModal businesses={profile?.role === 'admin' ? businesses : myBusinesses} onClose={() => setCreateModal(null)} onSuccess={(item) => { setJobs((items) => [item, ...items]); switchTab('jobs'); }} />}
    {createModal === 'event' && <HostEventModal businesses={profile?.role === 'admin' ? businesses : myBusinesses} onClose={() => setCreateModal(null)} onSuccess={(item) => { setEvents((items) => [item, ...items]); switchTab('events'); }} />}
    {createModal === 'post' && profile && <CreatePostModal profile={profile} onClose={() => setCreateModal(null)} onSuccess={(item) => { setCommunityPosts((items) => [item, ...items]); switchTab('community'); }} />}
    {createModal === 'talent' && <JoinTalentModal onClose={() => setCreateModal(null)} onSuccess={(item) => { setTalent((items) => [item, ...items]); switchTab('talent'); }} />}
  </div>;
}
