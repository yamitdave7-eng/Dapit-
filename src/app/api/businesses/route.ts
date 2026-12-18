import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { createBusiness, databaseError, getBusinesses, getOwnedBusinesses } from '@/lib/db';
import { isAuthFailure, requireAccount } from '@/lib/api-auth';
import type { Business } from '@/types';

async function isValidImageFile(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (file.type === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (file.type === 'image/png') return bytes.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10';
  if (file.type === 'image/webp') return String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  return false;
}

function parseImageList(value: unknown): string[] | null {
  let parsed = value;
  if (typeof value === 'string') {
    try { parsed = JSON.parse(value); } catch { return null; }
  }
  if (parsed === undefined) return [];
  if (!Array.isArray(parsed) || parsed.length > 8 || parsed.some((item) => typeof item !== 'string' || item.length > 2048)) return null;
  return [...new Set(parsed as string[])];
}

function ownedBusinessPhotoPath(url: string, userId: string) {
  try {
    const parsed = new URL(url);
    const configuredOrigin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || '').origin;
    const marker = '/storage/v1/object/public/business-images/';
    if (parsed.origin !== configuredOrigin || !parsed.pathname.includes(marker)) return null;
    const path = decodeURIComponent(parsed.pathname.slice(parsed.pathname.indexOf(marker) + marker.length));
    if (!path.startsWith(`${userId}/`) || path.includes('..')) return null;
    return path;
  } catch { return null; }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || undefined;
    const category = searchParams.get('category') || undefined;
    if (searchParams.get('mine') === 'true') {
      const auth = await requireAccount(['student', 'business_owner', 'resident', 'admin']);
      if (isAuthFailure(auth)) return auth.response;
      const businesses = auth.context.profile.role === 'admin'
        ? await getBusinesses(search, category)
        : await getOwnedBusinesses(auth.context.user.id);
      return NextResponse.json({ success: true, data: businesses }, { headers: { 'Cache-Control': 'no-store' } });
    }
    const businesses = await getBusinesses(search, category);
    return NextResponse.json({ success: true, data: businesses }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ success: false, error: databaseError(error) }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAccount(['student', 'business_owner', 'resident', 'admin']);
  if (isAuthFailure(auth)) return auth.response;
  let uploadedPath: string | null = null;
  try {
    const multipart = request.headers.get('content-type')?.includes('multipart/form-data') || false;
    const form = multipart ? await request.formData() : null;
    const body = (form
      ? Object.fromEntries([...form.entries()].filter(([key]) => key !== 'imageFile'))
      : await request.json()) as Record<string, unknown>;
    const imageFile = form?.get('imageFile');
    if (!body.name || !body.category || !body.address) {
      return NextResponse.json({ success: false, error: 'Name, category, and address are required' }, { status: 400 });
    }
    const country = body.country === 'United States' ? 'United States' : body.country === 'Philippines' ? 'Philippines' : null;
    const operatingTier = ['small', 'medium', 'large'].includes(String(body.operatingTier)) ? String(body.operatingTier) : null;
    if (!country || !operatingTier) return NextResponse.json({ success: false, error: 'Choose a supported country and business scale.' }, { status: 400 });
    if (imageFile instanceof File && imageFile.size > 5 * 1024 * 1024) return NextResponse.json({ success: false, error: 'Choose an image smaller than 5 MB.' }, { status: 413 });
    if (imageFile instanceof File && !['image/jpeg', 'image/png', 'image/webp'].includes(imageFile.type)) return NextResponse.json({ success: false, error: 'Upload a JPG, PNG, or WebP image.' }, { status: 415 });
    if (imageFile instanceof File && (!imageFile.size || !await isValidImageFile(imageFile))) return NextResponse.json({ success: false, error: 'That file does not look like a valid image. Choose a JPG, PNG, or WebP photo.' }, { status: 415 });
    const requestedImages = parseImageList(body.images);
    if (requestedImages === null || requestedImages.some((url) => !ownedBusinessPhotoPath(url, auth.context.user.id))) {
      return NextResponse.json({ success: false, error: 'Business photos must come from your DAPIT photo upload.' }, { status: 400 });
    }
    let image = requestedImages[0] || (typeof body.image === 'string' ? body.image : '');
    if (imageFile instanceof File) {
      const extension = imageFile.type === 'image/jpeg' ? 'jpg' : imageFile.type.slice('image/'.length);
      uploadedPath = `${auth.context.user.id}/${randomUUID()}.${extension}`;
      const { error: uploadError } = await auth.context.supabase.storage.from('business-images').upload(uploadedPath, imageFile, {
        contentType: imageFile.type, cacheControl: '31536000', upsert: false,
      });
      if (uploadError) throw new Error(uploadError.message.includes('Bucket not found') ? 'Business photo storage is not set up yet. Run supabase/business-images.sql in Supabase first.' : uploadError.message);
      image = auth.context.supabase.storage.from('business-images').getPublicUrl(uploadedPath).data.publicUrl;
    }
    const images = [...(imageFile instanceof File ? [image] : []), ...requestedImages].slice(0, 8);
    if (!images.length && image) images.push(image);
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
      images,
      openHours: String(body.openHours || 'By appointment'),
      tags: tags.filter((tag) => typeof tag === 'string' && tag.trim()).slice(0, 12),
      hiringActive: body.hiringActive === true || body.hiringActive === 'true',
    }, auth.context.user.id);
    const { error: monetizationError } = await auth.context.supabase.from('business_monetization').insert({
      business_id: business.id,
      owner_id: auth.context.user.id,
      country,
      operating_tier: operatingTier,
      ad_plan: 'none',
    });
    if (monetizationError) {
      await auth.context.supabase.from('marketplace_records').delete().eq('id', business.id);
      throw new Error(monetizationError.message.includes('business_monetization') ? 'Run supabase/demo-revenue.sql in Supabase to save demo booking and ad details.' : monetizationError.message);
    }
    return NextResponse.json({ success: true, data: { ...business, ownerId: auth.context.user.id } }, { status: 201 });
  } catch (error) {
    if (uploadedPath) await auth.context.supabase.storage.from('business-images').remove([uploadedPath]).catch(() => undefined);
    return NextResponse.json({ success: false, error: databaseError(error) }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAccount(['student', 'business_owner', 'resident', 'admin']);
  if (isAuthFailure(auth)) return auth.response;
  let uploadedPath: string | null = null;
  try {
    const multipart = request.headers.get('content-type')?.includes('multipart/form-data') || false;
    const form = multipart ? await request.formData() : null;
    const body = (form
      ? Object.fromEntries([...form.entries()].filter(([key]) => key !== 'imageFile'))
      : await request.json()) as Record<string, unknown>;
    const id = typeof body.id === 'string' ? body.id : '';
    if (!id) return NextResponse.json({ success: false, error: 'Choose a business listing to edit.' }, { status: 400 });

    const { data: row, error: readError } = await auth.context.supabase.from('marketplace_records')
      .select('id,owner_id,data').eq('id', id).eq('kind', 'business').maybeSingle();
    if (readError) throw readError;
    if (!row) return NextResponse.json({ success: false, error: 'Business listing not found.' }, { status: 404 });
    if (row.owner_id !== auth.context.user.id && auth.context.profile.role !== 'admin') {
      return NextResponse.json({ success: false, error: 'You can only edit a business listing you manage.' }, { status: 403 });
    }

    const categoryOptions: Business['category'][] = ['Café & Dining', 'Retail & Goods', 'Tech & Innovation', 'Services & Trades', 'Arts & Culture', 'Wellness & Fitness'];
    if (typeof body.name !== 'string' || !body.name.trim() || typeof body.address !== 'string' || !body.address.trim()
      || !categoryOptions.includes(body.category as Business['category'])) {
      return NextResponse.json({ success: false, error: 'Business name, category, and address are required.' }, { status: 400 });
    }

    const imageFile = form?.get('imageFile');
    if (imageFile instanceof File && imageFile.size > 5 * 1024 * 1024) return NextResponse.json({ success: false, error: 'Choose an image smaller than 5 MB.' }, { status: 413 });
    if (imageFile instanceof File && !['image/jpeg', 'image/png', 'image/webp'].includes(imageFile.type)) return NextResponse.json({ success: false, error: 'Upload a JPG, PNG, or WebP image.' }, { status: 415 });
    if (imageFile instanceof File && (!imageFile.size || !await isValidImageFile(imageFile))) return NextResponse.json({ success: false, error: 'That file does not look like a valid image.' }, { status: 415 });

    const oldImages: string[] = [...new Set([
      ...(Array.isArray(row.data.images) ? (row.data.images as unknown[]).filter((item: unknown): item is string => typeof item === 'string') : []),
      ...(typeof row.data.image === 'string' ? [row.data.image] : []),
    ])];
    const requestedImages: string[] | null = body.images === undefined ? oldImages : parseImageList(body.images);
    if (requestedImages === null || requestedImages.some((url) => !oldImages.includes(url) && !ownedBusinessPhotoPath(url, auth.context.user.id))) {
      return NextResponse.json({ success: false, error: 'Business photos must come from your DAPIT photo upload.' }, { status: 400 });
    }
    let image = requestedImages[0] || (typeof row.data.image === 'string' ? row.data.image : '');
    if (imageFile instanceof File) {
      const extension = imageFile.type === 'image/jpeg' ? 'jpg' : imageFile.type.slice('image/'.length);
      uploadedPath = `${auth.context.user.id}/${randomUUID()}.${extension}`;
      const { error: uploadError } = await auth.context.supabase.storage.from('business-images').upload(uploadedPath, imageFile, {
        contentType: imageFile.type, cacheControl: '31536000', upsert: false,
      });
      if (uploadError) throw new Error(uploadError.message.includes('Bucket not found') ? 'Business photo storage is not set up yet. Run supabase/business-images.sql first.' : uploadError.message);
      image = auth.context.supabase.storage.from('business-images').getPublicUrl(uploadedPath).data.publicUrl;
    }
    const images: string[] = [...(imageFile instanceof File ? [image] : []), ...requestedImages].slice(0, 8);
    if (!images.length && image) images.push(image);

    const existingTags = Array.isArray(row.data.tags) ? row.data.tags : [];
    let tags: string[] = existingTags.filter((tag: unknown): tag is string => typeof tag === 'string');
    if (typeof body.tags === 'string') {
      try {
        const parsed: unknown = JSON.parse(body.tags);
        tags = Array.isArray(parsed) ? parsed.filter((tag: unknown): tag is string => typeof tag === 'string') : body.tags.split(',').map((tag) => tag.trim());
      } catch { tags = body.tags.split(',').map((tag) => tag.trim()); }
    }
    const updatedData = {
      ...row.data,
      name: body.name.trim().slice(0, 120),
      category: body.category,
      tagline: typeof body.tagline === 'string' ? body.tagline.slice(0, 180) : '',
      description: typeof body.description === 'string' ? body.description.slice(0, 4000) : '',
      address: body.address.trim().slice(0, 240),
      neighborhood: typeof body.neighborhood === 'string' ? body.neighborhood.slice(0, 120) : '',
      phone: typeof body.phone === 'string' ? body.phone.slice(0, 40) : '',
      email: typeof body.email === 'string' ? body.email.trim().slice(0, 254) : '',
      website: typeof body.website === 'string' ? body.website.slice(0, 500) : '',
      openHours: typeof body.openHours === 'string' ? body.openHours.slice(0, 180) : '',
      tags: tags.filter((tag) => tag.trim()).slice(0, 12),
      hiringActive: body.hiringActive === true || body.hiringActive === 'true',
      image,
      images,
    };
    const query = auth.context.supabase.from('marketplace_records').update({ data: updatedData, updated_at: new Date().toISOString() }).eq('id', id).eq('kind', 'business');
    if (auth.context.profile.role !== 'admin') query.eq('owner_id', auth.context.user.id);
    const { error: updateError } = await query;
    if (updateError) throw updateError;

    const removedPhotoPaths = oldImages.filter((url) => !images.includes(url)).map((url) => ownedBusinessPhotoPath(url, auth.context.user.id)).filter((path): path is string => Boolean(path));
    if (removedPhotoPaths.length) {
      await auth.context.supabase.storage.from('business-images').remove(removedPhotoPaths).catch(() => undefined);
    }
    return NextResponse.json({ success: true, data: { ...updatedData, id, ownerId: row.owner_id || undefined } });
  } catch (error) {
    if (uploadedPath) await auth.context.supabase.storage.from('business-images').remove([uploadedPath]).catch(() => undefined);
    return NextResponse.json({ success: false, error: databaseError(error) }, { status: 500 });
  }
}
