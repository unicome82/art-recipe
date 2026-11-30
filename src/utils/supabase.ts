import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

export const supabase = url && key ? createClient(url, key, { auth: { flowType: 'pkce' } }) : null;

export function authRedirect() {
  return new URL(import.meta.env.BASE_URL, window.location.href).href;
}
