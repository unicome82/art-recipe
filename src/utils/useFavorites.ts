import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// Favorites saved in this browser before they moved to the account.
function legacyKey(userId: string) {
  return `my-studio-bookmarks:${userId}`;
}
function legacyFavorites(userId: string): string[] {
  try {
    const data = JSON.parse(localStorage.getItem(legacyKey(userId)) ?? '[]');
    return Array.isArray(data) ? data.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** The signed-in member's favorite image IDs, oldest first, stored in Supabase. */
export function useFavorites(userId: string | null | undefined, pendingId?: string) {
  const [loaded, setLoaded] = useState<{ userId: string; ids: string[] } | null>(null);
  const ids = loaded && loaded.userId === userId ? loaded.ids : [];
  const ready = Boolean(userId && loaded?.userId === userId);

  useEffect(() => {
    const client = supabase;
    if (!userId || !client) return;
    let active = true;
    async function load(owner: string) {
      if (!client) return;
      // Move favorites kept in this browser to the account once, then forget the local copy.
      const local = [...new Set([...legacyFavorites(owner), ...(pendingId ? [pendingId] : [])])];
      if (local.length) {
        const { error } = await client.rpc('add_favorites', { image_ids: local.slice(0, 500) });
        if (!error) {
          try {
            localStorage.removeItem(legacyKey(owner));
          } catch {
            /* Storage may be disabled. */
          }
        }
      }
      const { data, error } = await client
        .from('favorites')
        .select('image_id')
        .order('created_at', { ascending: true });
      if (!active) return;
      const rows = error || !Array.isArray(data) ? [] : data.map((row) => String(row.image_id));
      setLoaded({ userId: owner, ids: rows });
    }
    void load(userId);
    return () => {
      active = false;
    };
    // The pending favorite only matters for the first load after sign-in.
  }, [userId]);

  function update(next: (current: string[]) => string[]) {
    setLoaded((current) =>
      current && current.userId === userId ? { ...current, ids: next(current.ids) } : current,
    );
  }

  /** Adds or removes a favorite at once and undoes it if the server refuses. */
  async function toggle(id: string) {
    const client = supabase;
    if (!userId || !client) return true;
    const adding = !ids.includes(id);
    update((current) => (adding ? [...current, id] : current.filter((x) => x !== id)));
    const { error } = adding
      ? await client.rpc('add_favorites', { image_ids: [id] })
      : await client.from('favorites').delete().eq('image_id', id);
    if (!error) return true;
    update((current) => (adding ? current.filter((x) => x !== id) : [...current, id]));
    return false;
  }

  /** Drops an image that no longer exists; the database removes its rows itself. */
  function forget(id: string) {
    update((current) => current.filter((x) => x !== id));
  }

  return { ids, ready, toggle, forget };
}
