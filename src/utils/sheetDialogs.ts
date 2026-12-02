// Mobile popups slide down before they close. Some browsers (Safari) take a dialog off
// screen the moment close() runs, so close() first plays the sheet's exit animation and
// closes when it ends. Escape goes through the same path, except in dialogs marked
// data-own-cancel, which decide for themselves (for example, not while uploading).
const sheets = '.save-style-dialog, .modal';
const exitLimit = 600;

function animates(dialog: HTMLDialogElement) {
  return (
    dialog.open &&
    dialog.matches(sheets) &&
    window.matchMedia('(max-width: 600px)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

if (typeof HTMLDialogElement !== 'undefined') {
  const close = HTMLDialogElement.prototype.close;
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement, value?: string) {
    if (!animates(this)) return close.call(this, value);
    if ('closing' in this.dataset) return;
    this.dataset.closing = '';
    let done = false;
    const ended = (event: AnimationEvent) => event.target === this && finish();
    const finish = () => {
      if (done) return;
      done = true;
      this.removeEventListener('animationend', ended);
      delete this.dataset.closing;
      close.call(this, value);
    };
    this.addEventListener('animationend', ended);
    window.setTimeout(finish, exitLimit);
  };
  document.addEventListener(
    'cancel',
    (event) => {
      const dialog = event.target;
      if (
        dialog instanceof HTMLDialogElement &&
        !('ownCancel' in dialog.dataset) &&
        animates(dialog)
      ) {
        event.preventDefault();
        dialog.close();
      }
    },
    true,
  );
}

// On phones a sheet can also be dragged down to close it. A drag starts only while
// everything under the finger is scrolled to the top, so scrolling content still works.
// Letting go past the threshold (or flicking) asks the dialog to cancel, as Escape does;
// a dialog that refuses (for example while uploading) springs back.
function sheetAt(target: EventTarget | null) {
  if (!(target instanceof Element)) return null;
  const dialog = target.closest('dialog');
  if (
    !(dialog instanceof HTMLDialogElement) ||
    !dialog.open ||
    'closing' in dialog.dataset ||
    !dialog.matches(sheets) ||
    !window.matchMedia('(max-width: 600px)').matches
  )
    return null;
  for (let node: Element | null = target; node; node = node.parentElement) {
    if (node.scrollTop > 0) return null;
    if (node === dialog) break;
  }
  return dialog;
}

if (typeof document !== 'undefined') {
  let drag: {
    dialog: HTMLDialogElement;
    x: number;
    y: number;
    time: number;
    offset: number;
    speed: number;
    active: boolean;
  } | null = null;

  const settle = (dialog: HTMLDialogElement) => {
    dialog.style.transition = 'transform var(--transition-duration) ease-out';
    dialog.style.transform = '';
    dialog.addEventListener('transitionend', () => (dialog.style.transition = ''), {
      once: true,
    });
  };

  document.addEventListener(
    'touchstart',
    (event) => {
      drag = null;
      if (event.touches.length !== 1) return;
      const dialog = sheetAt(event.target);
      if (!dialog) return;
      const touch = event.touches[0];
      drag = {
        dialog,
        x: touch.clientX,
        y: touch.clientY,
        time: 0,
        offset: 0,
        speed: 0,
        active: false,
      };
    },
    { passive: true },
  );
  document.addEventListener(
    'touchmove',
    (event) => {
      if (!drag) return;
      if (event.touches.length !== 1) {
        if (drag.active) settle(drag.dialog);
        drag = null;
        return;
      }
      const touch = event.touches[0];
      const dy = touch.clientY - drag.y;
      if (!drag.active) {
        if (dy < 0 || Math.abs(touch.clientX - drag.x) > dy) {
          if (Math.abs(touch.clientX - drag.x) > 8 || dy < -8) drag = null;
          return;
        }
        if (dy < 8) return;
        drag.active = true;
        drag.dialog.style.transition = '';
      }
      event.preventDefault();
      const offset = Math.max(0, dy);
      const elapsed = event.timeStamp - drag.time;
      if (drag.time && elapsed > 0) drag.speed = (offset - drag.offset) / elapsed;
      drag.offset = offset;
      drag.time = event.timeStamp;
      drag.dialog.style.transform = `translateY(${drag.offset}px)`;
    },
    { passive: false },
  );
  const release = (event: TouchEvent) => {
    const current = drag;
    drag = null;
    if (!current?.active) return;
    const { dialog, offset } = current;
    // A flick: still moving down at over 0.5px/ms when the finger lifts.
    const flick = current.speed > 0.5 && event.timeStamp - current.time < 100;
    if (offset < Math.min(120, dialog.offsetHeight / 4) && !flick) return settle(dialog);
    const cancel = new Event('cancel', { cancelable: true });
    if (dialog.dispatchEvent(cancel) && dialog.open) dialog.close();
    if (dialog.open && !('closing' in dialog.dataset)) settle(dialog);
  };
  document.addEventListener('touchend', release);
  document.addEventListener('touchcancel', release);
  document.addEventListener(
    'close',
    (event) => {
      if (event.target instanceof HTMLDialogElement) event.target.style.transform = '';
    },
    true,
  );
}

// For popups that leave the page when closed: slide the sheet down first, then remove it.
export function closeSheet(dialog: HTMLDialogElement | null, then: () => void) {
  if (!dialog || !animates(dialog)) return then();
  dialog.addEventListener('close', then, { once: true });
  dialog.close();
}
