import { lazy, type ComponentType } from 'react';

const reloadKey = 'my-studio-chunk-reload';

// After a deploy, a page opened earlier asks for code files that no longer exist,
// and the host answers with the HTML page instead. Reload once to fetch the new build.
export function loadFreshChunk<T>(load: () => Promise<T>): Promise<T> {
  return load().then(
    (module) => {
      try {
        sessionStorage.removeItem(reloadKey);
      } catch {
        // Nothing to clear when storage is unavailable.
      }
      return module;
    },
    (error: unknown) => {
      let reloaded = true;
      try {
        reloaded = sessionStorage.getItem(reloadKey) !== null;
        if (!reloaded) sessionStorage.setItem(reloadKey, '1');
      } catch {
        // Without storage, do not risk a reload loop.
      }
      if (reloaded) throw error;
      window.location.reload();
      return new Promise<T>(() => {});
    },
  );
}

/** A component loaded on first use, with `preload` to fetch it ahead of that. */
// Any props, as React.lazy accepts.
export function lazyChunk<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  let pending: Promise<{ default: T }> | undefined;
  const preload = () => (pending ??= loadFreshChunk(load));
  return Object.assign(lazy(preload), { preload });
}
