import { NextRequest, NextResponse } from 'next/server';
import type { EventAttendee } from '@/types';
import { isAuthFailure, requireAccount } from '@/lib/api-auth';
import { createClient } from '@/lib/supabase/server';

type RouteContext = { params: Promise<{ id: string }> };

async function getManagedEvent(id: string, ownerId: string, isAdmin: boolean, supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data: event, error } = await supabase.from('marketplace_records')
    .select('id,owner_id').eq('id', id).eq('kind', 'event').maybeSingle();
  if (error) throw error;
  if (!event) return { response: NextResponse.json({ success: false, error: 'Event not found.' }, { status: 404 }) };
  if (!isAdmin && event.owner_id !== ownerId) {
    return { response: NextResponse.json({ success: false, error: 'Only the event organizer can manage attendance.' }, { status: 403 }) };
  }
  return { event };
}

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const auth = await requireAccount();
  if (isAuthFailure(auth)) return auth.response;
  try {
    const { id } = await params;
    const managed = await getManagedEvent(id, auth.context.user.id, auth.context.profile.role === 'admin', auth.context.supabase);
    if ('response' in managed) return managed.response;

    const [{ data: rsvps, error: rsvpError }, { data: checkIns, error: checkInError }] = await Promise.all([
      auth.context.supabase.from('record_interactions').select('user_id,created_at').eq('record_id', id).eq('interaction_type', 'rsvp').order('created_at', { ascending: true }),
      auth.context.supabase.from('event_attendance').select('user_id,checked_in_at').eq('event_id', id),
    ]);
    if (rsvpError) throw rsvpError;
    if (checkInError) throw checkInError;
    const userIds = [...new Set((rsvps || []).map((rsvp) => rsvp.user_id))];
    const { data: profiles, error: profileError } = userIds.length
      ? await auth.context.supabase.from('profiles').select('id,display_name,avatar_url,role').in('id', userIds)
      : { data: [], error: null };
    if (profileError) throw profileError;
    const profileMap = new Map((profiles || []).map((profile) => [profile.id, profile]));
    const checkedInMap = new Map((checkIns || []).map((checkIn) => [checkIn.user_id, checkIn.checked_in_at]));
    const attendees: EventAttendee[] = (rsvps || []).flatMap((rsvp) => {
      const profile = profileMap.get(rsvp.user_id);
      if (!profile) return [];
      return [{
        userId: profile.id,
        displayName: profile.display_name,
        avatarUrl: profile.avatar_url || '',
        role: profile.role,
        registeredAt: rsvp.created_at,
        checkedInAt: checkedInMap.get(profile.id) || null,
      }];
    });
    return NextResponse.json({ success: true, data: { attendees, registeredCount: attendees.length, actualCount: attendees.filter((attendee) => attendee.checkedInAt).length } });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Could not load event attendees.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const auth = await requireAccount();
  if (isAuthFailure(auth)) return auth.response;
  try {
    const { id } = await params;
    const managed = await getManagedEvent(id, auth.context.user.id, auth.context.profile.role === 'admin', auth.context.supabase);
    if ('response' in managed) return managed.response;
    const body = await request.json().catch(() => ({}));
    const userId = typeof body.userId === 'string' ? body.userId : '';
    if (!userId || typeof body.checkedIn !== 'boolean') {
      return NextResponse.json({ success: false, error: 'Choose an attendee and check-in status.' }, { status: 400 });
    }

    if (body.checkedIn) {
      const { error } = await auth.context.supabase.from('event_attendance').insert({ event_id: id, user_id: userId, checked_in_by: auth.context.user.id });
      if (error && error.code !== '23505') throw error;
    } else {
      const { error } = await auth.context.supabase.from('event_attendance').delete().eq('event_id', id).eq('user_id', userId);
      if (error) throw error;
    }
    return NextResponse.json({ success: true, data: { userId, checkedIn: body.checkedIn } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not update attendee check-in.';
    const status = message.toLowerCase().includes('row-level security') ? 403 : 400;
    return NextResponse.json({ success: false, error: status === 403 ? 'This member is not registered for the event.' : message }, { status });
  }
}
