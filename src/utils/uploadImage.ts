import type { ImageVisibility } from '../types';
import { supabase } from './supabase';

export const imageBucket = 'my-studio-images';

export function imagePath(userId: string, id: string, rendition: 'full' | 'thumbnail') {
  return `${userId}/${id}/${rendition === 'full' ? 'image' : 'thumb'}.webp`;
}

async function encodeWebP(image: ImageBitmap, edge: number, quality: number) {
  const scale = Math.min(1, edge / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('image');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/webp', quality),
  );
  if (blob?.type !== 'image/webp') throw new Error('image');
  if (blob.size > 3 * 1024 * 1024) throw new Error('size');
  return { blob, width: canvas.width, height: canvas.height };
}

export async function uploadImage(
  file: File,
  id: string,
  fileName: string,
  promptId: string,
  visibility: ImageVisibility,
  onProgress: (percent: number) => void,
) {
  if (!supabase) throw new Error('configuration');
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) throw new Error('auth');
  const userId = data.session.user.id;
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('image');
  });
  let full;
  let thumb;
  try {
    if (bitmap.width * bitmap.height > 40_000_000) throw new Error('image');
    full = await encodeWebP(bitmap, 2048, 0.84);
    thumb = await encodeWebP(bitmap, 480, 0.78);
  } finally {
    bitmap.close();
  }
  onProgress(25);
  const reserved = await supabase.rpc('begin_image_upload', {
    image_id: id,
    linked_prompt: promptId || null,
    image_width: full.width,
    image_height: full.height,
    image_bytes: full.blob.size + thumb.blob.size,
    original_name: fileName,
    image_visibility: visibility,
  });
  if (reserved.error) {
    const errors: Record<string, string> = {
      image_limit_reached: 'limit',
      duplicate_image_name: 'duplicate-name',
      invalid_image_name: 'invalid-name',
    };
    throw new Error(
      errors[reserved.error.message] ?? (reserved.error.code === 'PT404' ? 'prompt' : 'service'),
    );
  }
  if (reserved.data === 'ready') return;
  const bucket = supabase.storage.from(imageBucket);
  for (const [rendition, blob] of [
    ['full', full.blob],
    ['thumbnail', thumb.blob],
  ] as const) {
    const result = await bucket.upload(imagePath(userId, id, rendition), blob, {
      contentType: 'image/webp',
      upsert: true,
    });
    if (result.error) throw result.error;
    onProgress(rendition === 'full' ? 75 : 95);
  }
  const done = await supabase.rpc('finish_image_upload', { image_id: id });
  if (done.error) throw done.error;
  onProgress(100);
}
