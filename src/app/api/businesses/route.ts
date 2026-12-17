import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { createBusiness, databaseError, getBusinesses, getOwnedBusinesses } from '@/lib/db';
import { isAuthFailure, requireAccount } from '@/lib/api-auth';

async function isValidImageFile(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (file.type === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (file.type === 'image/png') return bytes.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10';
  if (file.type === 'image/webp') return String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  return false;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || undefined;
    const category = searchParams.get('category') || undefined;
    if (searchParams.get('mine') === 'true') {
      const auth = await requireAccount(['business_owner', 'admin']);
      if (isAuthFailure(auth)) return auth.response;
      const businesses = auth.context.profile.role === 'admin'
        ? await getBusinesses(search, category)
        : await getOwnedBusinesses(auth.context.user.id);
      return NextResponse.json({ success: true, data: businesses });
    }
    const businesses = await getBusinesses(search, category);
    return NextResponse.json({ success: true, data: businesses });
  } catch (error) {
    return NextResponse.json({ success: false, error: databaseError(error) }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAccount(['business_owner', 'resident', 'admin']);
  if (isAuthFailure(auth)) return auth.response;
  let uploadedPath: string | null = null;
  try {
    const multipart = request.headers.get('content-type')?.includes('multipart/form-data') || false;
    const form = multipart ? await request.formData() : null;
    const body: Record<string, FormDataEntryValue | unknown> = form
      ? Object.fromEntries([...form.entries()].filter(([key]) => key !== 'imageFile'))
      : await request.json();
    const imageFile = form?.get('imageFile');
    if (!body.name || !body.category || !body.address) {
      return NextResponse.json({ success: false, error: 'Name, category, and address are required' }, { status: 400 });
    }
    if (imageFile instanceof File && imageFile.size > 5 * 1024 * 1024) return NextResponse.json({ success: false, error: 'Choose an image smaller than 5 MB.' }, { status: 413 });
    if (imageFile instanceof File && !['image/jpeg', 'image/png', 'image/webp'].includes(imageFile.type)) return NextResponse.json({ success: false, error: 'Upload a JPG, PNG, or WebP image.' }, { status: 415 });
    if (imageFile instanceof File && (!imageFile.size || !await isValidImageFile(imageFile))) return NextResponse.json({ success: false, error: 'That file does not look like a valid image. Choose a JPG, PNG, or WebP photo.' }, { status: 415 });
    let image = typeof body.image === 'string' ? body.image : '';
    if (imageFile instanceof File) {
      const extension = imageFile.type === 'image/jpeg' ? 'jpg' : imageFile.type.slice('image/'.length);
      uploadedPath = `${auth.context.user.id}/${randomUUID()}.${extension}`;
      const { error: uploadError } = await auth.context.supabase.storage.from('business-images').upload(uploadedPath, imageFile, {
        contentType: imageFile.type, cacheControl: '31536000', upsert: false,
      });
      if (uploadError) throw new Error(uploadError.message.includes('Bucket not found') ? 'Business photo storage is not set up yet. Run supabase/business-images.sql in Supabase first.' : uploadError.message);
      image = auth.context.supabase.storage.from('business-images').getPublicUrl(uploadedPath).data.publicUrl;
    }
    let tags: string[] = ['Local Business', 'Community'];
    if (typeof body.tags === 'string') {
      try { const parsed: unknown = JSON.parse(body.tags); tags = Array.isArray(parsed) ? parsed.filter((tag): tag is string => typeof tag === 'string') : body.tags.split(',').map((tag) => tag.trim()); }
      catch { tags = body.tags.split(',').map((tag) => tag.trim()); }
    }
    else if (Array.isArray(body.tags)) tags = body.tags as string[];
    const business = await createBusiness({
      name: String(body.name),
      category: body.category as Parameters<typeof createBusiness>[0]['category'],
      tagline: String(body.tagline || 'Proud local business serving our community'),
      description: String(body.description || ''),
      address: String(body.address),
      neighborhood: String(body.neighborhood || 'Local District'),
      phone: String(body.phone || ''),
      email: typeof body.email === 'string' && body.email.trim() ? body.email.trim().slice(0, 254) : auth.context.user.email || '',
      website: String(body.website || ''),
      image: image || 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80',
      openHours: String(body.openHours || 'By appointment'),
      tags: tags.filter((tag) => typeof tag === 'string' && tag.trim()).slice(0, 12),
      hiringActive: body.hiringActive === true || body.hiringActive === 'true',
    }, auth.context.user.id);
    return NextResponse.json({ success: true, data: business }, { status: 201 });
  } catch (error) {
    if (uploadedPath) await auth.context.supabase.storage.from('business-images').remove([uploadedPath]).catch(() => undefined);
    return NextResponse.json({ success: false, error: databaseError(error) }, { status: 500 });
  }
}
