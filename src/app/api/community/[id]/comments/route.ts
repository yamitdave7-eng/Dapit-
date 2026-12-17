import { NextRequest, NextResponse } from 'next/server';
import { isAuthFailure, requireAccount } from '@/lib/api-auth';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const auth = await requireAccount();
  if (isAuthFailure(auth)) return auth.response;
  const { id } = await params;
  const { data: comments, error } = await auth.context.supabase.from('community_comments')
    .select('id,post_id,user_id,body,created_at').eq('post_id', id).order('created_at', { ascending: true }).limit(100);
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  const userIds = [...new Set((comments || []).map((comment) => comment.user_id))];
  const { data: profiles, error: profileError } = userIds.length
    ? await auth.context.supabase.from('profiles').select('id,display_name,avatar_url').in('id', userIds)
    : { data: [], error: null };
  if (profileError) return NextResponse.json({ success: false, error: profileError.message }, { status: 500 });
  const profileMap = new Map((profiles || []).map((profile) => [profile.id, profile]));
  return NextResponse.json({ success: true, data: (comments || []).map((comment) => {
    const author = profileMap.get(comment.user_id);
    return { id: comment.id, postId: comment.post_id, userId: comment.user_id, body: comment.body, createdAt: comment.created_at,
      authorName: author?.display_name || 'DAPIT member', avatarUrl: author?.avatar_url || '' };
  }) });
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  const auth = await requireAccount();
  if (isAuthFailure(auth)) return auth.response;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const comment = typeof body.comment === 'string' ? body.comment.trim() : '';
  if (!comment || comment.length > 1000) return NextResponse.json({ success: false, error: 'Comments must be between 1 and 1,000 characters.' }, { status: 400 });
  const { data, error } = await auth.context.supabase.from('community_comments')
    .insert({ post_id: id, user_id: auth.context.user.id, body: comment })
    .select('id,post_id,user_id,body,created_at').single();
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  return NextResponse.json({ success: true, data: { id: data.id, postId: data.post_id, userId: data.user_id,
    body: data.body, createdAt: data.created_at, authorName: auth.context.profile.display_name,
    avatarUrl: auth.context.profile.avatar_url || '' } }, { status: 201 });
}
