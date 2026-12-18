'use client';

import { createClient } from '@/lib/supabase/client';

export type UploadedBusinessPhotos = { urls: string[]; remove: () => Promise<void> };

export async function uploadBusinessPhotos(files: File[]): Promise<UploadedBusinessPhotos> {
  if (!files.length) return { urls: [], remove: async () => {} };
  const supabase = createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) throw new Error('Sign in again before uploading business photos.');
  const paths: string[] = [];
  const urls: string[] = [];
  const storage = supabase.storage.from('business-images');
  const remove = async () => {
    if (paths.length) await storage.remove(paths).catch(() => undefined);
  };
  try {
    for (const file of files) {
      const extension = file.type === 'image/jpeg' ? 'jpg' : file.type.slice('image/'.length);
      const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
      const { error } = await storage.upload(path, file, { contentType: file.type, cacheControl: '31536000', upsert: false });
      if (error) throw new Error(error.message.includes('Bucket not found') ? 'Business photo storage is not set up yet. Run supabase/business-images.sql first.' : error.message);
      paths.push(path);
      urls.push(storage.getPublicUrl(path).data.publicUrl);
    }
    return { urls, remove };
  } catch (error) {
    await remove();
    throw error;
  }
}
