import { NextRequest, NextResponse } from 'next/server';
import { isAuthFailure, requireAccount } from '@/lib/api-auth';

export async function POST(request: NextRequest) {
  const auth = await requireAccount();
  if (isAuthFailure(auth)) return auth.response;
  const body = await request.json().catch(() => ({}));
  const rating = Number(body.rating);
  const message = typeof body.message === 'string' ? body.message.trim().slice(0, 1500) : '';
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return NextResponse.json({ success: false, error: 'Choose a rating from 1 to 5 stars.' }, { status: 400 });
  }
  if (!message) return NextResponse.json({ success: false, error: 'Add a short note so the team knows what you think.' }, { status: 400 });
  const { error } = await auth.context.supabase.from('app_feedback').insert({ user_id: auth.context.user.id, rating, message });
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  return NextResponse.json({ success: true }, { status: 201 });
}

export async function GET() {
  const auth = await requireAccount(['admin']);
  if (isAuthFailure(auth)) return auth.response;
  const { data, error } = await auth.context.supabase.from('app_feedback').select('id,user_id,rating,message,created_at').order('created_at', { ascending: false }).limit(100);
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  const ids = [...new Set((data || []).map((item) => item.user_id))];
  const { data: profiles, error: profilesError } = ids.length
    ? await auth.context.supabase.from('profiles').select('id,display_name').in('id', ids)
    : { data: [], error: null };
  if (profilesError) return NextResponse.json({ success: false, error: profilesError.message }, { status: 500 });
  const names = new Map((profiles || []).map((profile) => [profile.id, profile.display_name]));
  return NextResponse.json({ success: true, data: (data || []).map((item) => ({ ...item, display_name: names.get(item.user_id) || 'Former member' })) }, { headers: { 'Cache-Control': 'no-store' } });
}
