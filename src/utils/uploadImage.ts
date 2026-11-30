import { supabase } from './supabase';

export const uploadEndpoint = import.meta.env.VITE_IMAGE_UPLOAD_URL?.trim();

export async function uploadImage(
  file: File,
  id: string,
  promptId: string,
  onProgress: (percent: number) => void,
) {
  if (!supabase || !uploadEndpoint) throw new Error('configuration');
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) throw new Error('auth');
  const { access_token } = data.session;
  await new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', uploadEndpoint!);
    request.timeout = 120_000;
    request.responseType = 'json';
    request.setRequestHeader('Authorization', `Bearer ${access_token}`);
    request.setRequestHeader('Content-Type', 'application/octet-stream');
    request.setRequestHeader('X-File-Name', encodeURIComponent(file.name));
    request.setRequestHeader('X-Upload-Id', id);
    if (promptId) request.setRequestHeader('X-Prompt-Id', promptId);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.upload.onload = () => onProgress(100);
    request.onload = () => {
      if (request.status === 201 && request.response?.id === id) resolve();
      else reject(new Error(request.response?.error || 'service'));
    };
    request.onerror = request.ontimeout = () => reject(new Error('network'));
    request.send(file);
  });
}
