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
const imageId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (request) => {
  if (request.method !== 'GET') return new Response(null, { status: 405, headers });
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id') ?? '';
  const rendition = searchParams.get('rendition');
  if (!imageId.test(id) || (rendition !== 'full' && rendition !== 'thumbnail'))
    return new Response(null, { status: 404, headers });

  const { data, error } = await client
    .from('images')
    .select('file_key,thumb_key')
    .eq('id', id)
    .eq('visibility', 'public')
    .eq('storage_state', 'ready')
    .eq('deleting', false)
    .maybeSingle();
  if (error) return new Response(null, { status: 503, headers });
  if (!data) return new Response(null, { status: 404, headers });

  const image = await client.storage
    .from('my-studio-images')
    .download(rendition === 'full' ? data.file_key : data.thumb_key);
  if (image.error) return new Response(null, { status: 503, headers });
  // Stored files never change once ready; the short lifetime bounds how long an image stays
  // cached after its owner makes it private.
  return new Response(image.data, {
    headers: {
      ...headers,
      'Cache-Control': 'public, max-age=300',
      'Content-Type': 'image/webp',
    },
  });
});
