import { useEffect, useState } from 'react';

/**
 * False for the first frame after a panel opens, so its frame and heading paint at once and
 * the longer lists below (filter options, builder options, detail tags) follow a frame later.
 */
export function useAfterFirstPaint() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return ready;
}
