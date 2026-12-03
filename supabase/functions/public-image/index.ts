import { createClient } from 'npm:@supabase/supabase-js@2.119.2';

const client = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);
const headers = {
  'Cache-Control': 'no-store',
  'Access-Control-Allow-Origin': '*',
  'X-Content-Type-Options': 'nosniff',
};
// Stored files never change once ready; the short lifetime bounds how long an image stays
// cached after its owner makes it private.
const cached = { ...headers, 'Cache-Control': 'public, max-age=300' };
const imageId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Thumbnails the gallery asks for together (src/utils/publicThumbnails.ts sends 12).
const bundleLimit = 24;

function publicImages(ids: string[]) {
  return client
    .from('images')
    .select('id,file_key,thumb_key')
    .in('id', ids)
    .eq('visibility', 'public')
    .eq('storage_state', 'ready')
    .eq('deleting', false);
}

function download(path: string) {
  return client.storage.from('my-studio-images').download(path);
}

// One frame per requested thumbnail, sent as soon as its download finishes:
// the 36-character id, a 4-byte big-endian length, then the WebP bytes (length 0 if missing).
// The format is read by src/utils/thumbnailBundle.ts.
function frame(id: string, bytes: Uint8Array) {
  const output = new Uint8Array(40 + bytes.length);
  output.set(new TextEncoder().encode(id.toLowerCase()));
  new DataView(output.buffer).setUint32(36, bytes.length);
  output.set(bytes, 40);
  return output;
}

async function bundle(ids: string[]) {
  const { data, error } = await publicImages(ids);
  if (error) return new Response(null, { status: 503, headers });
  const paths = new Map(data.map((row) => [row.id.toLowerCase(), row.thumb_key as string]));
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      await Promise.all(
        ids.map(async (id) => {
          const path = paths.get(id);
          const result = path ? await download(path).catch(() => null) : null;
          const bytes = result?.data ? new Uint8Array(await result.data.arrayBuffer()) : null;
          controller.enqueue(frame(id, bytes ?? new Uint8Array()));
        }),
      );
      controller.close();
    },
  });
  return new Response(body, {
    headers: { ...cached, 'Content-Type': 'application/octet-stream' },
  });
}

Deno.serve(async (request) => {
  if (request.method !== 'GET') return new Response(null, { status: 405, headers });
  const { searchParams } = new URL(request.url);
  const rendition = searchParams.get('rendition');
  const list = searchParams.get('ids');
  if (list !== null) {
    const ids = [...new Set(list.toLowerCase().split(','))];
    if (
      rendition !== 'thumbnail' ||
      ids.length > bundleLimit ||
      !ids.every((id) => imageId.test(id))
    )
      return new Response(null, { status: 404, headers });
    return bundle(ids);
  }

  const id = searchParams.get('id') ?? '';
  if (!imageId.test(id) || (rendition !== 'full' && rendition !== 'thumbnail'))
    return new Response(null, { status: 404, headers });

  const { data, error } = await publicImages([id]).maybeSingle();
  if (error) return new Response(null, { status: 503, headers });
  if (!data) return new Response(null, { status: 404, headers });

  const image = await download(rendition === 'full' ? data.file_key : data.thumb_key);
  if (image.error) return new Response(null, { status: 503, headers });
  return new Response(image.data, {
    headers: { ...cached, 'Content-Type': 'image/webp' },
  });
});
