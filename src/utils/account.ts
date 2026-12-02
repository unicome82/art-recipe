import { supabase } from './supabase';
import { imageBucket } from './uploadImage';

// Deletes the signed-in member's account: image files first through Storage, then the
// account, whose prompts, images and membership go with it on the server.
export async function deleteMyAccount() {
  if (!supabase) throw new Error('Account deletion unavailable');
  const begin = await supabase.rpc('begin_account_deletion');
  if (begin.error) throw begin.error;
  const rows = (begin.data ?? []) as { file_key: string; thumb_key: string }[];
  const keys = rows.flatMap((row) => [row.file_key, row.thumb_key]);
  for (let start = 0; start < keys.length; start += 100) {
    const { error } = await supabase.storage
      .from(imageBucket)
      .remove(keys.slice(start, start + 100));
    if (error) throw error;
  }
  const done = await supabase.rpc('delete_my_account');
  if (done.error) throw done.error;
  await supabase.auth.signOut({ scope: 'local' });
}
