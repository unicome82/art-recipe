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

// For popups that leave the page when closed: slide the sheet down first, then remove it.
export function closeSheet(dialog: HTMLDialogElement | null, then: () => void) {
  if (!dialog || !animates(dialog)) return then();
  dialog.addEventListener('close', then, { once: true });
  dialog.close();
}
