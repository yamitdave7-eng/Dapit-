import { NextResponse } from 'next/server';
import { isAuthFailure, requireAccount } from '@/lib/api-auth';

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: RouteContext) {
  const auth = await requireAccount(['student', 'business_owner', 'resident', 'admin']);
  if (isAuthFailure(auth)) return auth.response;

  try {
    const { id } = await params;
    const { data: event, error: lookupError } = await auth.context.supabase.from('marketplace_records')
      .select('id,owner_id').eq('id', id).eq('kind', 'event').maybeSingle();
    if (lookupError) throw lookupError;
    if (!event) return NextResponse.json({ success: false, error: 'Event not found.' }, { status: 404 });

    const isAdmin = auth.context.profile.role === 'admin';
    if (!isAdmin && event.owner_id !== auth.context.user.id) {
      return NextResponse.json({ success: false, error: 'Only the event organizer can remove this event.' }, { status: 403 });
    }

    const { error: deleteError } = await auth.context.supabase.from('marketplace_records').delete().eq('id', id).eq('kind', 'event');
    if (deleteError) throw deleteError;
    return NextResponse.json({ success: true, data: { id } });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Could not remove this event.' }, { status: 500 });
  }
}
