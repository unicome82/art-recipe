// Toasts appear next to the control that caused them, where the eye already is.
// The last pressed control's position is kept; a toast long after it (an upload finishing)
// shows at the top of the screen instead.
const anchorLifetime = 5000;
const margin = 16;
const gap = 8;
let last: { rect: DOMRect; time: number } | null = null;

function remember(event: Event) {
  if (event instanceof KeyboardEvent && event.key !== 'Enter' && event.key !== ' ') return;
  const target = event.target instanceof Element ? event.target : null;
  const control = target?.closest('button, a, input, select, textarea, label, [role="button"]');
  if (control) last = { rect: control.getBoundingClientRect(), time: Date.now() };
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', remember, true);
  document.addEventListener('keydown', remember, true);
}

export function toastPlacement(width: number, height: number, centered = false) {
  const viewWidth = window.innerWidth;
  const viewHeight = window.innerHeight;
  if (centered)
    return {
      top: Math.round((viewHeight - height) / 2),
      left: Math.round((viewWidth - width) / 2),
    };
  const anchor = last && Date.now() - last.time < anchorLifetime ? last.rect : null;
  const clampLeft = (left: number) =>
    Math.round(Math.min(Math.max(left, margin), viewWidth - width - margin));
  if (!anchor) return { top: margin, left: clampLeft((viewWidth - width) / 2) };
  // Above the control, or below it when there is no room above.
  let top = anchor.top - height - gap;
  if (top < margin) top = anchor.bottom + gap;
  top = Math.min(top, viewHeight - height - margin);
  return { top: Math.round(top), left: clampLeft(anchor.left + anchor.width / 2 - width / 2) };
}
