import 'server-only';
import { randomUUID } from 'node:crypto';
import { createClient } from '@/lib/supabase/server';
import type { Application, Business, CommunityPost, Event, Job, TalentProfile } from '@/types';
import {
  initialApplications,
  initialBusinesses,
  initialCommunityPosts,
  initialEvents,
  initialJobs,
  initialTalent,
} from '@/lib/initialData';

type RecordKind = 'business' | 'event' | 'job' | 'community' | 'talent';
type MarketplaceRow = { id: string; kind: RecordKind; owner_id: string | null; data: Record<string, unknown> };
type ApplicationRow = { id: string; job_id: string; applicant_id: string; data: Record<string, unknown>; status: Application['status']; created_at: string };
type ActiveAdPlacementRow = { business_id: string; plan: NonNullable<Business['adPlacement']>; expires_at: string; display_order: number };

const isConfigured = () => Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
const makeId = (prefix: string) => `${prefix}-${randomUUID()}`;
const messageOf = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') return error.message;
  return 'Database request failed';
};

async function listRecords<T>(kind: RecordKind): Promise<T[]> {
  if (!isConfigured()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from('marketplace_records').select('id,kind,owner_id,data').eq('kind', kind).order('created_at', { ascending: false });
  if (error) throw error;
  return (data as MarketplaceRow[]).map((row) => row.data as T);
}

async function insertRecord<T extends { id: string }>(kind: RecordKind, data: Omit<T, 'id'>, ownerId: string): Promise<T> {
  if (!isConfigured()) throw new Error('Connect Supabase to save marketplace content. See the deployment setup in README.md.');
  const id = makeId(kind);
  const record = { ...data, id } as T;
  const supabase = await createClient();
  const { error } = await supabase.from('marketplace_records').insert({ id, kind, owner_id: ownerId, data: record });
  if (error) throw error;
  return record;
}

function matchesSearch(value: unknown, search?: string) {
  if (!search) return true;
  return Object.values(value as Record<string, unknown>).some((entry) => String(Array.isArray(entry) ? entry.join(' ') : entry ?? '').toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
}

async function getActiveAdPlacements(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data, error } = await supabase.from('business_ad_placements')
    .select('business_id,plan,expires_at,display_order').order('display_order', { ascending: true });
  if (error) throw error;
  return new Map(((data || []) as ActiveAdPlacementRow[]).map((placement) => [placement.business_id, placement]));
}

export async function getBusinesses(search?: string, category?: string) {
  let businesses: Business[];
  let adPlacements = new Map<string, ActiveAdPlacementRow>();
  if (isConfigured()) {
    const supabase = await createClient();
    const [{ data, error }, placements] = await Promise.all([
      supabase.from('marketplace_records').select('id,owner_id,data').eq('kind', 'business').order('created_at', { ascending: false }),
      getActiveAdPlacements(supabase),
    ]);
    if (error) throw error;
    businesses = (data as MarketplaceRow[]).map((row) => ({ ...(row.data as unknown as Business), ownerId: row.owner_id || undefined }));
    adPlacements = placements;
  } else {
    businesses = [...initialBusinesses];
  }
  const events = isConfigured() ? await listRecords<Event>('event') : [...initialEvents];
  const jobs = isConfigured() ? await listRecords<Job>('job') : [...initialJobs];
  return businesses
    .filter((business) => !category || category === 'All' || business.category === category)
    .filter((business) => matchesSearch(business, search))
    .map((business) => {
      const activeJobsCount = jobs.filter((job) => job.businessId === business.id).length;
      const activeEventsCount = events.filter((event) => event.businessId === business.id).length;
      const placement = adPlacements.get(business.id);
      return { ...business, adPlacement: placement?.plan, adPlacementExpiresAt: placement?.expires_at, adDisplayOrder: placement?.display_order, activeJobsCount, activeEventsCount, hiringActive: business.hiringActive || activeJobsCount > 0 };
    })
    .sort((first, second) => {
      const firstRank = first.adPlacement === 'spotlight' ? 2 : first.adPlacement === 'featured' ? 1 : 0;
      const secondRank = second.adPlacement === 'spotlight' ? 2 : second.adPlacement === 'featured' ? 1 : 0;
      return secondRank - firstRank || (firstRank ? (first.adDisplayOrder || 0) - (second.adDisplayOrder || 0) : second.rating - first.rating);
    });
}

export async function getBusinessById(id: string) {
  return (await getBusinesses()).find((business) => business.id === id) || null;
}

export async function createBusiness(data: Omit<Business, 'id' | 'rating' | 'reviewsCount' | 'isVerified' | 'activeJobsCount' | 'activeEventsCount'>, ownerId: string) {
  return insertRecord<Business>('business', {
    ...data,
    rating: 0,
    reviewsCount: 0,
    isVerified: false,
    activeJobsCount: 0,
    activeEventsCount: 0,
  }, ownerId);
}

export async function getEvents(search?: string, category?: string, userId?: string) {
  if (!isConfigured()) {
    return [...initialEvents].filter((event) => (!category || category === 'All' || event.category === category) && matchesSearch(event, search));
  }

  const supabase = await createClient();
  const { data: rows, error } = await supabase.from('marketplace_records')
    .select('id,owner_id,data').eq('kind', 'event').order('created_at', { ascending: false });
  if (error) throw error;
  let isAdmin = false;
  if (userId) {
    const { data: account, error: accountError } = await supabase.from('profiles').select('role').eq('id', userId).maybeSingle();
    if (accountError) throw accountError;
    isAdmin = account?.role === 'admin';
  }
  const events = (rows || []).map((row) => ({
    ...(row.data as Event),
    id: row.id,
    isOrganizer: Boolean(userId && (row.owner_id === userId || isAdmin)),
  }));
  const filteredEvents = events.filter((event) => (!category || category === 'All' || event.category === category) && matchesSearch(event, search));
  if (!userId || !filteredEvents.length) return filteredEvents;

  const eventIds = filteredEvents.map((event) => event.id);
  const { data: rsvps, error: rsvpError } = await supabase.from('record_interactions').select('record_id,user_id')
    .eq('interaction_type', 'rsvp').in('record_id', eventIds);
  if (rsvpError) throw rsvpError;
  const attending = new Set((rsvps || []).filter((rsvp) => rsvp.user_id === userId).map((rsvp) => rsvp.record_id));
  const counts = new Map<string, number>();
  for (const rsvp of rsvps || []) counts.set(rsvp.record_id, (counts.get(rsvp.record_id) || 0) + 1);
  return filteredEvents
    .map((event) => ({ ...event, attendees: attending.has(event.id) ? [userId] : [], rsvpCount: event.isOrganizer ? (counts.get(event.id) || 0) : event.rsvpCount }));
}

export async function createEvent(data: Omit<Event, 'id' | 'rsvpCount' | 'attendees'>, ownerId: string) {
  return insertRecord<Event>('event', { ...data, rsvpCount: 0, attendees: [] }, ownerId);
}

export async function rsvpEvent(eventId: string, userId: string) {
  if (!isConfigured()) throw new Error('Connect Supabase to RSVP to events.');
  const event = (await listRecords<Event>('event')).find((item) => item.id === eventId);
  if (!event) return null;
  const supabase = await createClient();
  const { data: existing, error: findError } = await supabase.from('record_interactions').select('record_id').eq('record_id', eventId).eq('interaction_type', 'rsvp').eq('user_id', userId).maybeSingle();
  if (findError) throw findError;
  if (existing) {
    const { error } = await supabase.from('record_interactions').delete().eq('record_id', eventId).eq('interaction_type', 'rsvp').eq('user_id', userId);
    if (error) throw error;
  } else {
    const rsvpClosesAt = event.rsvpDeadlineAt ? Date.parse(event.rsvpDeadlineAt) : Date.parse(`${event.date}T23:59:59`);
    if (rsvpClosesAt <= Date.now()) {
      throw new Error('RSVPs for this event are closed.');
    }
    const { error } = await supabase.from('record_interactions').insert({ record_id: eventId, interaction_type: 'rsvp', user_id: userId });
    if (error) throw error;
  }
  return (await getEvents(undefined, undefined, userId)).find((item) => item.id === eventId) || null;
}

export async function getJobs(search?: string, jobType?: string, workplaceType?: string) {
  const jobs = isConfigured() ? await listRecords<Job>('job') : [...initialJobs];
  return jobs.filter((job) => (!jobType || jobType === 'All' || job.jobType === jobType)
    && (!workplaceType || workplaceType === 'All' || job.workplaceType === workplaceType)
    && matchesSearch(job, search));
}

export async function createJob(data: Omit<Job, 'id' | 'postedAt' | 'applicantsCount'>, ownerId: string) {
  return insertRecord<Job>('job', { ...data, postedAt: new Date().toISOString(), applicantsCount: 0 }, ownerId);
}

function mapApplication(row: ApplicationRow): Application {
  return { ...(row.data as Omit<Application, 'id' | 'status' | 'appliedAt'>), applicantUserId: row.applicant_id, id: row.id, status: row.status, appliedAt: row.created_at } as Application;
}

export async function getApplications() {
  if (!isConfigured()) return [...initialApplications];
  const supabase = await createClient();
  const { data, error } = await supabase.from('applications').select('id,job_id,applicant_id,data,status,created_at').order('created_at', { ascending: false });
  if (error) throw error;
  const applications = ((data || []) as ApplicationRow[]).map(mapApplication);
  const userIds = [...new Set(applications.map((application) => application.applicantUserId).filter((id): id is string => Boolean(id)))];
  if (!userIds.length) return applications;
  const { data: profiles, error: profileError } = await supabase.from('profiles').select('id,display_name,role').in('id', userIds);
  if (profileError) throw profileError;
  const profileMap = new Map((profiles || []).map((profile) => [profile.id, profile]));
  return applications.map((application) => {
    const currentProfile = application.applicantUserId ? profileMap.get(application.applicantUserId) : undefined;
    return currentProfile ? { ...application, applicantName: currentProfile.display_name, applicantRole: currentProfile.role } : application;
  });
}

export async function createApplication(data: Omit<Application, 'id' | 'appliedAt' | 'status'>, applicantId: string) {
  if (!isConfigured()) throw new Error('Connect Supabase to submit applications.');
  const id = makeId('app');
  const supabase = await createClient();
  const { data: jobRow, error: jobError } = await supabase.from('marketplace_records').select('id,kind,data').eq('id', data.jobId).eq('kind', 'job').single();
  if (jobError || !jobRow) throw new Error('This job is no longer available.');
  const { error } = await supabase.from('applications').insert({ id, job_id: data.jobId, applicant_id: applicantId, data, status: 'Pending' });
  if (error) throw error;
  return { ...data, id, status: 'Pending', appliedAt: new Date().toISOString() } as Application;
}

export async function updateApplicationStatus(id: string, status: Application['status']) {
  if (!isConfigured()) throw new Error('Connect Supabase to manage applications.');
  const supabase = await createClient();
  const { data, error } = await supabase.from('applications').update({ status, updated_at: new Date().toISOString() }).eq('id', id).select('id,job_id,applicant_id,data,status,created_at').maybeSingle();
  if (error) throw error;
  return data ? mapApplication(data as ApplicationRow) : null;
}

export async function getCommunityPosts(category?: string, userId?: string) {
  let posts: CommunityPost[];
  let supabase: Awaited<ReturnType<typeof createClient>> | null = null;
  if (isConfigured()) {
    supabase = await createClient();
    const { data: rows, error } = await supabase.from('marketplace_records').select('id,owner_id,data').eq('kind', 'community').order('created_at', { ascending: false });
    if (error) throw error;
    posts = (rows || []).map((row) => ({ ...(row.data as CommunityPost), id: row.id, authorId: row.owner_id || undefined }));
    const authorIds = [...new Set(posts.map((post) => post.authorId).filter((id): id is string => Boolean(id)))];
    if (userId && authorIds.length) {
      const { data: profiles, error: profileError } = await supabase.from('profiles').select('id,display_name,role,avatar_url').in('id', authorIds);
      if (profileError) throw profileError;
      const profileMap = new Map((profiles || []).map((profile) => [profile.id, profile]));
      posts = posts.map((post) => {
        const currentProfile = post.authorId ? profileMap.get(post.authorId) : undefined;
        return currentProfile ? { ...post, authorName: currentProfile.display_name, authorRole: currentProfile.role, authorAvatar: currentProfile.avatar_url || '' } : post;
      });
    }
  } else {
    posts = [...initialCommunityPosts];
  }
  let liked = new Set<string>();
  if (supabase && userId) {
    const { data, error } = await supabase.from('record_interactions').select('record_id').eq('interaction_type', 'like').eq('user_id', userId);
    if (error) throw error;
    liked = new Set((data || []).map((item) => item.record_id));
  }
  let commentCounts = new Map<string, number>();
  if (supabase && userId) {
    const { data: commentRows } = await supabase.from('community_comments').select('post_id');
    const counts = new Map<string, number>();
    for (const row of commentRows || []) counts.set(row.post_id, (counts.get(row.post_id) || 0) + 1);
    commentCounts = counts;
  }
  return posts.filter((post) => !category || category === 'All' || post.category === category).map((post) => ({ ...post, commentsCount: Math.max(post.commentsCount || 0, commentCounts.get(post.id) || 0), likedByMe: liked.has(post.id) }));
}

export async function createCommunityPost(data: Omit<CommunityPost, 'id' | 'likes' | 'commentsCount' | 'createdAt'>, ownerId: string) {
  return insertRecord<CommunityPost>('community', { ...data, authorId: ownerId, likes: 0, commentsCount: 0, createdAt: new Date().toISOString() }, ownerId);
}

export async function likeCommunityPost(postId: string, userId: string) {
  if (!isConfigured()) throw new Error('Connect Supabase to like community posts.');
  const supabase = await createClient();
  const { data: existing, error: findError } = await supabase.from('record_interactions').select('record_id').eq('record_id', postId).eq('interaction_type', 'like').eq('user_id', userId).maybeSingle();
  if (findError) throw findError;
  const result = existing
    ? await supabase.from('record_interactions').delete().eq('record_id', postId).eq('interaction_type', 'like').eq('user_id', userId)
    : await supabase.from('record_interactions').insert({ record_id: postId, interaction_type: 'like', user_id: userId });
  const { error } = result;
  if (error) throw error;
  return (await getCommunityPosts(undefined, userId)).find((post) => post.id === postId) || null;
}

export async function getAdminAnalytics() {
  const supabase = await createClient();
  const count = async (table: string, filters: [string, 'eq' | 'gte' | 'lt', string][] = []) => {
    let query = supabase.from(table).select('*', { count: 'exact', head: true });
    for (const [column, operator, value] of filters) {
      if (operator === 'eq') query = query.eq(column, value);
      else if (operator === 'gte') query = query.gte(column, value);
      else query = query.lt(column, value);
    }
    const { count: total, error } = await query;
    if (error) throw error;
    return total || 0;
  };
  const [users, listings, posts, applications, likes, followers, friendRequests, friends, signIns] = await Promise.all([
    count('profiles'), count('marketplace_records'), count('marketplace_records', [['kind', 'eq', 'community']]),
    count('applications'), count('record_interactions', [['interaction_type', 'eq', 'like']]),
    count('social_connections', [['kind', 'eq', 'follow']]),
    count('social_connections', [['kind', 'eq', 'friend'], ['status', 'eq', 'pending']]),
    count('social_connections', [['kind', 'eq', 'friend'], ['status', 'eq', 'accepted']]),
    count('login_history'),
  ]);
  const since = new Date(); since.setDate(since.getDate() - 6); since.setHours(0, 0, 0, 0);
  const days = await Promise.all(Array.from({ length: 7 }, async (_, index) => {
    const from = new Date(since); from.setDate(since.getDate() + index);
    const to = new Date(from); to.setDate(to.getDate() + 1);
    const [newUsers, newPosts, newApplications, newSignIns] = await Promise.all([
      count('profiles', [['created_at', 'gte', from.toISOString()], ['created_at', 'lt', to.toISOString()]]),
      count('marketplace_records', [['kind', 'eq', 'community'], ['created_at', 'gte', from.toISOString()], ['created_at', 'lt', to.toISOString()]]),
      count('applications', [['created_at', 'gte', from.toISOString()], ['created_at', 'lt', to.toISOString()]]),
      count('login_history', [['created_at', 'gte', from.toISOString()], ['created_at', 'lt', to.toISOString()]]),
    ]);
    return { date: from.toISOString().slice(0, 10), users: newUsers, posts: newPosts, applications: newApplications, signIns: newSignIns };
  }));
  const currentMonth = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
  const months = await Promise.all(Array.from({ length: 12 }, async (_, index) => {
    const from = new Date(Date.UTC(currentMonth.getUTCFullYear(), currentMonth.getUTCMonth() - 11 + index, 1));
    const to = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 1));
    const range: [string, 'gte' | 'lt', string][] = [['created_at', 'gte', from.toISOString()], ['created_at', 'lt', to.toISOString()]];
    const [newUsers, newBusinesses, newPosts, newApplications, newSignIns, newLikes, newFollows] = await Promise.all([
      count('profiles', range),
      count('marketplace_records', [['kind', 'eq', 'business'], ...range]),
      count('marketplace_records', [['kind', 'eq', 'community'], ...range]),
      count('applications', range),
      count('login_history', range),
      count('record_interactions', [['interaction_type', 'eq', 'like'], ...range]),
      count('social_connections', [['kind', 'eq', 'follow'], ...range]),
    ]);
    return { month: from.toISOString().slice(0, 7), users: newUsers, businesses: newBusinesses, posts: newPosts, applications: newApplications, signIns: newSignIns, likes: newLikes, follows: newFollows };
  }));
  const { data: loginRows, error: loginError } = await supabase.from('login_history').select('id,user_id,email,created_at').order('created_at', { ascending: false }).limit(100);
  if (loginError) throw loginError;
  const loginUserIds = [...new Set((loginRows || []).map((row) => row.user_id))];
  const { data: loginProfiles, error: loginProfilesError } = loginUserIds.length
    ? await supabase.from('profiles').select('id,display_name,role').in('id', loginUserIds)
    : { data: [], error: null };
  if (loginProfilesError) throw loginProfilesError;
  const profileById = new Map((loginProfiles || []).map((profile) => [profile.id, profile]));
  const recentSignIns = (loginRows || []).map((row) => ({ ...row, display_name: profileById.get(row.user_id)?.display_name || 'Former member', role: profileById.get(row.user_id)?.role || 'unknown' }));
  return { totals: { users, listings, posts, applications, likes, followers, friendRequests, friends, signIns }, days, months, recentSignIns };
}

export async function recordLoginEvent(userId: string, email: string) {
  const supabase = await createClient();
  const { error } = await supabase.from('login_history').insert({ user_id: userId, email });
  if (error) throw error;
}

export async function getPeople(currentUserId: string) {
  const supabase = await createClient();
  const [{ data: profiles, error: profileError }, { data: relations, error: relationError }] = await Promise.all([
    supabase.from('profiles').select('id,display_name,role,location,bio,avatar_url').neq('id', currentUserId).order('created_at', { ascending: false }).limit(100),
    supabase.from('social_connections').select('actor_id,target_id,kind,status').or(`actor_id.eq.${currentUserId},target_id.eq.${currentUserId}`),
  ]);
  if (profileError) throw profileError;
  if (relationError) throw relationError;
  return (profiles || []).map((person) => {
    const follow = (relations || []).find((item) => item.kind === 'follow' && item.actor_id === currentUserId && item.target_id === person.id);
    const outgoing = (relations || []).find((item) => item.kind === 'friend' && item.actor_id === currentUserId && item.target_id === person.id);
    const incoming = (relations || []).find((item) => item.kind === 'friend' && item.actor_id === person.id && item.target_id === currentUserId);
    return { ...person, following: Boolean(follow), friendStatus: outgoing?.status === 'accepted' || incoming?.status === 'accepted' ? 'accepted' : outgoing?.status === 'pending' ? 'pending' : incoming?.status === 'pending' ? 'incoming' : 'none' };
  });
}

export async function setSocialConnection(actorId: string, targetId: string, kind: 'follow' | 'friend', action: 'toggle-follow' | 'request' | 'accept' | 'remove') {
  const supabase = await createClient();
  const table = supabase.from('social_connections');
  const { data: existing, error: findError } = await table.select('actor_id,target_id,kind,status').eq('actor_id', actorId).eq('target_id', targetId).eq('kind', kind).maybeSingle();
  if (findError) throw findError;
  if (kind === 'follow') {
    if (existing) { const { error } = await table.delete().eq('actor_id', actorId).eq('target_id', targetId).eq('kind', kind); if (error) throw error; return false; }
    const { error } = await table.insert({ actor_id: actorId, target_id: targetId, kind, status: 'accepted' });
    if (error) throw error; return true;
  }
  if (action === 'accept') {
    const { error } = await table.update({ status: 'accepted', updated_at: new Date().toISOString() }).eq('actor_id', targetId).eq('target_id', actorId).eq('kind', 'friend').eq('status', 'pending');
    if (error) throw error; return 'accepted';
  }
  if (action === 'remove') {
    const { error } = await table.delete().eq('kind', 'friend').or(`and(actor_id.eq.${actorId},target_id.eq.${targetId}),and(actor_id.eq.${targetId},target_id.eq.${actorId})`);
    if (error) throw error; return 'none';
  }
  if (existing) return existing.status;
  const { error } = await table.insert({ actor_id: actorId, target_id: targetId, kind: 'friend', status: 'pending' });
  if (error) throw error; return 'pending';
}

export async function getTalentProfiles(search?: string, role?: string, userId?: string) {
  let profiles: TalentProfile[];
  if (isConfigured()) {
    const supabase = await createClient();
    const { data, error } = await supabase.from('marketplace_records').select('id,owner_id,data').eq('kind', 'talent').order('created_at', { ascending: false });
    if (error) throw error;
    profiles = (data || []).map((row) => ({ ...(row.data as TalentProfile), id: row.id, userId: row.owner_id || undefined }));
    const ownerIds = [...new Set(profiles.map((profile) => profile.userId).filter((id): id is string => Boolean(id)))];
    if (userId && ownerIds.length) {
      const { data: accountProfiles, error: profileError } = await supabase.from('profiles').select('id,display_name,avatar_url').in('id', ownerIds);
      if (profileError) throw profileError;
      const currentProfiles = new Map((accountProfiles || []).map((profile) => [profile.id, profile]));
      profiles = profiles.map((profile) => {
        const currentProfile = profile.userId ? currentProfiles.get(profile.userId) : undefined;
        return currentProfile ? { ...profile, name: currentProfile.display_name, avatar: currentProfile.avatar_url || '' } : profile;
      });
    }
  } else {
    profiles = [...initialTalent];
  }
  return profiles.filter((profile) => (!role || role === 'All' || profile.role === role) && matchesSearch(profile, search));
}

export async function createTalentProfile(data: Omit<TalentProfile, 'id'>, ownerId: string) {
  const profile = await insertRecord<TalentProfile>('talent', data, ownerId);
  return { ...profile, userId: ownerId };
}

export async function getAdminUsers() {
  const supabase = await createClient();
  const { data, error } = await supabase.from('profiles').select('id,display_name,role,location,created_at').order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function updateUserRole(id: string, role: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.from('profiles').update({ role }).eq('id', id).select('id,display_name,role,location,created_at').single();
  if (error) throw error;
  return data;
}

export async function getAdminSummary() {
  const supabase = await createClient();
  const kinds: RecordKind[] = ['business', 'event', 'job', 'community', 'talent'];
  const counts = await Promise.all(kinds.map(async (kind) => {
    const { count, error } = await supabase.from('marketplace_records').select('id', { count: 'exact', head: true }).eq('kind', kind);
    if (error) throw error;
    return [kind, count || 0] as const;
  }));
  const [{ count: users, error: usersError }, { count: applications, error: appsError }] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('applications').select('id', { count: 'exact', head: true }),
  ]);
  if (usersError) throw usersError;
  if (appsError) throw appsError;
  return { users: users || 0, applications: applications || 0, records: Object.fromEntries(counts) };
}

export async function getAdminRecords() {
  const supabase = await createClient();
  const { data, error } = await supabase.from('marketplace_records').select('id,kind,owner_id,data,created_at').order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  return data || [];
}

export async function removeMarketplaceRecord(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from('marketplace_records').delete().eq('id', id);
  if (error) throw error;
}

export async function seedDemoRecords() {
  const supabase = await createClient();
  const records = [
    ...initialBusinesses.map((data) => ({ id: data.id, kind: 'business', owner_id: null, data })),
    ...initialEvents.map((data) => ({ id: data.id, kind: 'event', owner_id: null, data: { ...data, attendees: [], rsvpCount: 0 } })),
    ...initialJobs.map((data) => ({ id: data.id, kind: 'job', owner_id: null, data: { ...data, applicantsCount: 0 } })),
    ...initialCommunityPosts.map((data) => ({ id: data.id, kind: 'community', owner_id: null, data })),
    ...initialTalent.map((data) => ({ id: data.id, kind: 'talent', owner_id: null, data })),
  ];
  const { error } = await supabase.from('marketplace_records').upsert(records, { onConflict: 'id', ignoreDuplicates: true });
  if (error) throw error;
  return { count: records.length };
}

export function databaseError(error: unknown) {
  return messageOf(error);
}

export async function getOwnedBusinesses(ownerId: string) {
  const supabase = await createClient();
  const [{ data, error }, adPlacements] = await Promise.all([
    supabase.from('marketplace_records').select('id,owner_id,data').eq('kind', 'business').eq('owner_id', ownerId).order('created_at', { ascending: false }),
    getActiveAdPlacements(supabase),
  ]);
  if (error) throw error;
  return (data || []).map((row) => {
    const placement = adPlacements.get(row.id);
    return { ...(row.data as Business), id: row.id, ownerId: row.owner_id || undefined, adPlacement: placement?.plan, adPlacementExpiresAt: placement?.expires_at, adDisplayOrder: placement?.display_order };
  });
}
