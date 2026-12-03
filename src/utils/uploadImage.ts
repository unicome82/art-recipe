import type { ImageVisibility } from '../types';
import { supabase } from './supabase';
import { readImageFormat } from './uploadLimits';

export const imageBucket = 'my-studio-images';

export function imagePath(userId: string, id: string, rendition: 'full' | 'thumbnail') {
  return `${userId}/${id}/${rendition === 'full' ? 'image' : 'thumb'}.webp`;
}

// One worker for the session, so the encoder loads once; encodes run one at a time.
let worker: Worker | null = null;
let queue: Promise<unknown> = Promise.resolve();

function encodeInWorker(pixels: ImageData, quality: number) {
  const run = queue.then(
    () =>
      new Promise<ArrayBuffer>((resolve, reject) => {
        worker ??= new Worker(new URL('./webpWorker.ts', import.meta.url), { type: 'module' });
        const active = worker;
        active.onmessage = (event: MessageEvent<{ bytes: ArrayBuffer | null }>) =>
          event.data.bytes ? resolve(event.data.bytes) : reject(new Error('webp-encoding'));
        active.onerror = () => {
          active.terminate();
          worker = null;
          reject(new Error('webp-encoding'));
        };
        active.postMessage({ pixels, quality }, [pixels.data.buffer]);
      }),
  );
  queue = run.catch(() => undefined);
  return run;
}

// The WASM encoder for browsers whose canvas cannot make WebP: in a worker when possible,
// otherwise on the page (which then pauses while it runs).
async function encodeWithWasm(pixels: ImageData, quality: number) {
  if (typeof Worker === 'function') {
    const copy = new ImageData(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height);
    const bytes = await encodeInWorker(copy, quality).catch(() => null);
    if (bytes) return bytes;
  }
  const { default: encode } = await import('@jsquash/webp/encode.js');
  return encode(pixels, { quality });
}

async function encodeWebP(image: ImageBitmap | HTMLImageElement, edge: number, quality: number) {
  const width = image instanceof HTMLImageElement ? image.naturalWidth : image.width;
  const height = image instanceof HTMLImageElement ? image.naturalHeight : image.height;
  if (width * height > 40_000_000) throw new Error('image-dimensions');
  const scale = Math.min(1, edge / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('webp-encoding');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  let blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/webp', quality),
  ).catch(() => null);
  if (blob?.type !== 'image/webp') {
    try {
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      const bytes = await encodeWithWasm(pixels, Math.round(quality * 100));
      blob = new Blob([bytes], { type: 'image/webp' });
    } catch {
      throw new Error('webp-encoding');
    }
  }
  if (blob.size > 3 * 1024 * 1024) throw new Error('size');
  return { blob, width: canvas.width, height: canvas.height };
}

// Upload list previews are drawn small, one file at a time, so a few large photos do not keep
// their full-size pixels in memory while the dialog is open.
const previewEdge = 160;
let previews: Promise<unknown> = Promise.resolve();

async function drawPreview(file: File) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = previewEdge / Math.min(bitmap.width, bitmap.height);
    if (scale >= 1) return null;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
  } finally {
    bitmap.close();
  }
}

/** A small preview address for an upload list item; falls back to the file itself. */
export function previewUrl(file: File) {
  const run = previews.then(async () => {
    const preview =
      typeof createImageBitmap === 'function' ? await drawPreview(file).catch(() => null) : null;
    return URL.createObjectURL(preview ?? file);
  });
  previews = run.catch(() => undefined);
  return run;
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
  const format = await readImageFormat(file);
  if (!format) throw new Error('image');
  const source = file.slice(0, file.size, format);
  const bitmap =
    typeof createImageBitmap === 'function'
      ? await createImageBitmap(source).catch(() => null)
      : null;
  const url = bitmap ? null : URL.createObjectURL(source);
  let full;
  let thumb;
  try {
    const image = bitmap ?? new Image();
    if (image instanceof HTMLImageElement && url) {
      image.src = url;
      await image.decode().catch(() => {
        throw new Error('image');
      });
    }
    full = await encodeWebP(image, 2048, 0.84);
    thumb = await encodeWebP(image, 480, 0.78);
  } finally {
    bitmap?.close();
    if (url) URL.revokeObjectURL(url);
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
