import { useEffect, useState } from 'react';

// Observe against the nearest scrolling ancestor so the margin also applies inside the
// desktop gallery panel, which scrolls on its own instead of the document.
function scrollRoot(element: Element) {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(parent).overflowY)) return parent;
  }
  return null;
}

export function useNearViewport<T extends Element>(target: T | null, margin = 600) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!target) return;
    if (typeof IntersectionObserver !== 'function') {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), {
      root: scrollRoot(target),
      rootMargin: `${margin}px 0px`,
    });
    observer.observe(target);
    return () => {
      observer.disconnect();
      setNear(false);
    };
  }, [target, margin]);
  return near;
}
