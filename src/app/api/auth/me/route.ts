import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { createClient } from '@/lib/supabase/server';

async function validImage(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (file.type === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (file.type === 'image/png') return bytes.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10';
  if (file.type === 'image/webp') return String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  return false;
}

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ success: true, data: null });
    const { data: profile, error } = await supabase.from('profiles').select('*').eq('id', user.id).single();
    if (error) throw error;
    return NextResponse.json({ success: true, data: { ...profile, email: user.email } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to load account';
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ success: false, error: 'Sign in to edit your profile.' }, { status: 401 });
  let uploadedPath: string | null = null;
  try {
    const isMultipart = request.headers.get('content-type')?.includes('multipart/form-data');
    const form = isMultipart ? await request.formData() : null;
    const body = form ? Object.fromEntries([...form.entries()].filter(([key]) => key !== 'avatarFile')) : await request.json();
    const displayName = typeof body.display_name === 'string' ? body.display_name.trim().slice(0, 80) : '';
    if (!displayName) return NextResponse.json({ success: false, error: 'Your name is required.' }, { status: 400 });
    let avatarUrl = typeof body.avatar_url === 'string' ? body.avatar_url.trim().slice(0, 1000) : '';
    const imageFile = form?.get('avatarFile');
    if (imageFile instanceof File) {
      if (!imageFile.size || imageFile.size > 5 * 1024 * 1024) return NextResponse.json({ success: false, error: 'Choose a profile photo smaller than 5 MB.' }, { status: 413 });
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(imageFile.type) || !await validImage(imageFile)) return NextResponse.json({ success: false, error: 'Upload a valid JPG, PNG, or WebP photo.' }, { status: 415 });
      const extension = imageFile.type === 'image/jpeg' ? 'jpg' : imageFile.type.slice('image/'.length);
      uploadedPath = `${user.id}/${randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from('business-images').upload(uploadedPath, imageFile, { contentType: imageFile.type, cacheControl: '31536000', upsert: false });
      if (uploadError) throw new Error(uploadError.message.includes('Bucket not found') ? 'Photo storage is not configured yet.' : uploadError.message);
      avatarUrl = supabase.storage.from('business-images').getPublicUrl(uploadedPath).data.publicUrl;
    }
    const { data: profile, error } = await supabase.from('profiles').update({
      display_name: displayName,
      location: typeof body.location === 'string' ? body.location.trim().slice(0, 120) : '',
      bio: typeof body.bio === 'string' ? body.bio.trim().slice(0, 500) : '',
      avatar_url: avatarUrl,
    }).eq('id', user.id).select('*').single();
    if (error) throw error;
    return NextResponse.json({ success: true, data: { ...profile, email: user.email } });
  } catch (error) {
    if (uploadedPath) await supabase.storage.from('business-images').remove([uploadedPath]).catch(() => undefined);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Could not save your profile.' }, { status: 500 });
  }
}
