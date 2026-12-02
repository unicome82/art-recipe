// The retired R2 upload counted images; Supabase now limits storage instead.
const legacyImageLimit = 100;
import { imageFormats, maxUploadBytes } from '../src/utils/uploadLimits';

interface Env {
  GALLERY_BUCKET: R2Bucket;
  IMAGES: ImagesBinding;
  APP_ORIGIN: string;
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const maxPixels = 40_000_000;
const longEdge = 2048;
const thumbnailWidth = 480;

class UploadError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(code);
  }
}

async function readFile(request: Request) {
  if (!request.body || Number(request.headers.get('content-length')) > maxUploadBytes)
    throw new UploadError('size', 413);
  const reader = request.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxUploadBytes) {
        await reader.cancel();
        throw new UploadError('size', 413);
      }
      chunks.push(new Uint8Array(value));
    }
  } finally {
    reader.releaseLock();
  }
  if (!length) throw new UploadError('image', 422);
  return new Blob(chunks);
}

async function convert(file: Blob, images: ImagesBinding) {
  let info: ImageInfoResponse;
  try {
    info = await images.info(file.stream());
  } catch (error) {
    if (typeof error === 'object' && error && 'code' in error && error.code === 9412)
      throw new UploadError('image', 422);
    throw error;
  }
  if (
    !('width' in info) ||
    !imageFormats.some((format) => format === info.format) ||
    !Number.isInteger(info.width) ||
    !Number.isInteger(info.height) ||
    info.width < 1 ||
    info.height < 1 ||
    info.width * info.height > maxPixels
  )
    throw new UploadError('image', 422);

  async function webp(transform: ImageTransform, quality: number) {
    const output = await images
      .input(file.stream())
      .transform(transform)
      .output({ format: 'image/webp', quality, anim: false });
    const response = output.response();
    if (!response.ok) throw new UploadError('conversion', 502);
    return response.arrayBuffer();
  }

  const full = await webp({ width: longEdge, height: longEdge, fit: 'scale-down' }, 84);
  const thumb = await webp(
    { width: thumbnailWidth, height: thumbnailWidth, fit: 'scale-down' },
    78,
  );
  const dimensions = await images.info(new Blob([full]).stream());
  if (!('width' in dimensions)) throw new UploadError('conversion', 502);
  return { full, thumb, width: dimensions.width, height: dimensions.height };
}

function supabaseRequest(env: Env, path: string, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  headers.set('apikey', env.SUPABASE_SERVICE_ROLE_KEY);
  if (!headers.has('authorization'))
    headers.set('authorization', `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`);
  return fetch(new URL(path, env.SUPABASE_URL), { ...init, headers, redirect: 'error' });
}

async function owner(request: Request, env: Env) {
  const token = request.headers.get('authorization');
  if (!token?.startsWith('Bearer ')) throw new UploadError('auth', 401);
  const response = await supabaseRequest(env, '/auth/v1/user', {
    headers: { authorization: token },
  });
  if (response.status === 401 || response.status === 403) throw new UploadError('auth', 401);
  if (!response.ok) throw new UploadError('service', 503);
  const user = await response.json<{ id: string }>();
  if (!uuid.test(user.id)) throw new UploadError('auth', 401);
  return user.id;
}

async function upload(request: Request, env: Env) {
  const userId = await owner(request, env);
  const id = request.headers.get('x-upload-id') ?? '';
  const promptId = request.headers.get('x-prompt-id');
  let fileName = '';
  try {
    fileName = decodeURIComponent(request.headers.get('x-file-name') ?? '').trim();
  } catch {
    throw new UploadError('image', 422);
  }
  if (
    !uuid.test(id) ||
    (promptId !== null && !uuid.test(promptId)) ||
    !fileName ||
    [...fileName].length > 255 ||
    /[\x00-\x1f\x7f]/u.test(fileName)
  )
    throw new UploadError('image', 422);

  async function savedImages(imageId?: string) {
    const query = new URLSearchParams({ select: 'id,file_key', user_id: `eq.${userId}` });
    if (imageId) query.set('id', `eq.${imageId}`);
    const response = await supabaseRequest(env, `/rest/v1/images?${query}`);
    if (!response.ok) throw new UploadError('service', 503);
    return response.json<{ id: string; file_key: string }[]>();
  }
  const existing = await savedImages();
  if (existing.some((image) => image.id === id)) return { id };
  if (existing.length >= legacyImageLimit) throw new UploadError('limit', 409);

  const { full, thumb, width, height } = await convert(await readFile(request), env.IMAGES);
  const prefix = `${userId}/${id}/${crypto.randomUUID()}`;
  const fileKey = `${prefix}/image.webp`;
  const thumbKey = `${prefix}/thumb.webp`;
  const httpMetadata = { contentType: 'image/webp' };
  let possibleCommit = false;
  try {
    await env.GALLERY_BUCKET.put(fileKey, full, { httpMetadata });
    await env.GALLERY_BUCKET.put(thumbKey, thumb, { httpMetadata });
    possibleCommit = true;
    const result = await supabaseRequest(env, '/rest/v1/images', {
      method: 'POST',
      headers: { 'content-type': 'application/json', prefer: 'return=minimal' },
      body: JSON.stringify({
        id,
        user_id: userId,
        prompt_id: promptId,
        file_key: fileKey,
        thumb_key: thumbKey,
        width,
        height,
        bytes: full.byteLength + thumb.byteLength,
        file_name: fileName,
      }),
    });
    if (result.ok) return { id };
    // A proxy failure can arrive after a successful write. Preserve the objects in that case.
    if (result.status >= 500) throw new UploadError('service', 503);
    possibleCommit = false;
    const failure = await result.json<{ code?: string }>();
    if (failure.code === '23505' && (await savedImages(id)).length) {
      await env.GALLERY_BUCKET.delete([fileKey, thumbKey]);
      return { id };
    }
    if (failure.code === 'PT409') throw new UploadError('limit', 409);
    if (failure.code === 'PT404') throw new UploadError('prompt', 404);
    throw new UploadError('service', 503);
  } catch (error) {
    if (possibleCommit) {
      const [saved] = await savedImages(id).catch(() => []);
      if (saved) {
        if (saved.file_key !== fileKey) {
          await env.GALLERY_BUCKET.delete([fileKey, thumbKey]).catch(() => {
            console.error('Upload object cleanup failed', id);
          });
        }
        return { id };
      }
      console.error('Upload commit could not be confirmed', id);
    } else {
      try {
        await env.GALLERY_BUCKET.delete([fileKey, thumbKey]);
      } catch {
        console.error('Upload object cleanup failed', id);
      }
    }
    throw error;
  }
}

async function galleryAsset(request: Request, env: Env, id: string, rendition?: string) {
  const userId = await owner(request, env);
  if (!uuid.test(id)) throw new UploadError('not_found', 404);
  const filters = new URLSearchParams({ id: `eq.${id}`, user_id: `eq.${userId}` });
  const path = `/rest/v1/images?${filters}`;
  const response = await supabaseRequest(env, `${path}&select=file_key,thumb_key,deleting`);
  if (!response.ok) throw new UploadError('service', 503);
  const [image] =
    await response.json<{ file_key: string; thumb_key: string; deleting: boolean }[]>();
  if (request.method === 'GET') {
    if (!image || image.deleting) throw new UploadError('not_found', 404);
    const object = await env.GALLERY_BUCKET.get(
      rendition === 'thumbnail' ? image.thumb_key : image.file_key,
    );
    if (!object) throw new UploadError('not_found', 404);
    return new Response(object.body, {
      headers: {
        'content-type': 'image/webp',
        'x-content-type-options': 'nosniff',
      },
    });
  }
  if (image) {
    // Keep the row as a retry record until both private objects have been removed.
    if (!image.deleting) {
      const marked = await supabaseRequest(env, path, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', prefer: 'return=minimal' },
        body: JSON.stringify({ deleting: true }),
      });
      if (!marked.ok) throw new UploadError('service', 503);
    }
    await env.GALLERY_BUCKET.delete([image.file_key, image.thumb_key]);
    const removed = await supabaseRequest(env, path, { method: 'DELETE' });
    if (!removed.ok) throw new UploadError('service', 503);
  }
  return new Response(null, { status: 204 });
}

export default {
  async fetch(request, env) {
    const headers = new Headers({ 'cache-control': 'no-store', vary: 'Origin' });
    const origin = request.headers.get('origin');
    if (origin && origin !== env.APP_ORIGIN)
      return Response.json({ error: 'origin' }, { status: 403, headers });
    if (origin) headers.set('access-control-allow-origin', origin);
    const path = new URL(request.url).pathname;
    const asset = /^\/images\/([^/]+)(?:\/(thumbnail|full))?$/.exec(path);
    if (path !== '/upload' && !asset)
      return Response.json({ error: 'route' }, { status: 404, headers });
    if (request.method === 'OPTIONS') {
      headers.set('access-control-allow-methods', 'GET, POST, DELETE, OPTIONS');
      headers.set(
        'access-control-allow-headers',
        'Authorization, Content-Type, X-Upload-Id, X-Prompt-Id, X-File-Name',
      );
      return new Response(null, { status: 204, headers });
    }
    try {
      if (path === '/upload' && request.method === 'POST') {
        return Response.json(await upload(request, env), { status: 201, headers });
      }
      if (asset && request.method === (asset[2] ? 'GET' : 'DELETE')) {
        const response = await galleryAsset(request, env, asset[1], asset[2]);
        for (const [name, value] of headers) response.headers.set(name, value);
        return response;
      }
      return Response.json({ error: 'method' }, { status: 405, headers });
    } catch (error) {
      if (error instanceof UploadError)
        return Response.json({ error: error.code }, { status: error.status, headers });
      console.error('Image request failed', error instanceof Error ? error.name : 'Unknown');
      return Response.json({ error: 'service' }, { status: 503, headers });
    }
  },
} satisfies ExportedHandler<Env>;
