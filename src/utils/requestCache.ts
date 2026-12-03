/** Remembers recent requests by key so a repeated view reuses the answer or the one in flight. */
export function requestCache(maxAge: number, maxEntries: number, now = () => Date.now()) {
  const entries = new Map<string, { at: number; value: Promise<unknown> }>();
  return {
    get<T>(key: string, load: () => Promise<T>): Promise<T> {
      const hit = entries.get(key);
      if (hit && now() - hit.at < maxAge) return hit.value as Promise<T>;
      entries.delete(key);
      const value = load();
      entries.set(key, { at: now(), value });
      // A failed request is tried again next time instead of being remembered.
      value.catch(() => {
        if (entries.get(key)?.value === value) entries.delete(key);
      });
      // Maps keep insertion order, so the first key is the oldest.
      while (entries.size > maxEntries) entries.delete(entries.keys().next().value!);
      return value;
    },
    clear() {
      entries.clear();
    },
  };
}
