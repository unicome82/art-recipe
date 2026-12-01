import { useEffect, useRef } from 'react';

interface TurnstileApi {
  render: (
    element: HTMLElement,
    options: {
      sitekey: string;
      size: 'flexible';
      appearance: 'interaction-only';
      callback: (token: string) => void;
      'expired-callback': () => void;
      'error-callback': () => void;
    },
  ) => string;
  reset: (widget: string) => void;
  remove: (widget: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() ?? '';
const scriptUrl = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loading: Promise<TurnstileApi> | null = null;

function loadTurnstile() {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = scriptUrl;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject());
    script.onerror = () => {
      loading = null;
      reject();
    };
    document.head.append(script);
  });
  return loading;
}

/** Cloudflare Turnstile check for email sign-in; `resetKey` asks for a fresh token. */
export default function Turnstile({
  onToken,
  resetKey,
}: {
  onToken: (token: string) => void;
  resetKey: number;
}) {
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<{ api: TurnstileApi; id: string } | null>(null);
  const tokenHandler = useRef(onToken);
  tokenHandler.current = onToken;
  useEffect(() => {
    let active = true;
    loadTurnstile()
      .then((api) => {
        if (!active || !container.current) return;
        const id = api.render(container.current, {
          sitekey: turnstileSiteKey,
          size: 'flexible',
          // Stays hidden unless Cloudflare needs the visitor to interact.
          appearance: 'interaction-only',
          callback: (token) => tokenHandler.current(token),
          'expired-callback': () => tokenHandler.current(''),
          'error-callback': () => tokenHandler.current(''),
        });
        widget.current = { api, id };
      })
      .catch(() => tokenHandler.current(''));
    return () => {
      active = false;
      if (widget.current) widget.current.api.remove(widget.current.id);
      widget.current = null;
    };
  }, []);
  useEffect(() => {
    if (!resetKey || !widget.current) return;
    tokenHandler.current('');
    widget.current.api.reset(widget.current.id);
  }, [resetKey]);
  return <div ref={container} />;
}
