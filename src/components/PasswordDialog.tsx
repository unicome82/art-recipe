import { forwardRef, useId, useImperativeHandle, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from './Icon';
import Turnstile, { turnstileSiteKey } from './Turnstile';
import { supabase } from '../utils/supabase';
import { minPasswordLength } from '../utils/password';

export interface PasswordDialogHandle {
  open: () => void;
}

const messages = {
  short: 'Use at least {{min}} characters.',
  mismatch: 'The new passwords do not match.',
  unchanged: 'Choose a password different from the current one.',
  wrong: 'The current password is incorrect.',
  weak: 'Choose a stronger password.',
  error: 'Could not change the password. Try again.',
} as const;

// Changing the password first signs in again with the current one, so only someone who
// knows it can set a new one. Rendered beside the account dialog, not inside it.
const PasswordDialog = forwardRef<PasswordDialogHandle, { email: string }>(function PasswordDialog(
  { email },
  ref,
) {
  const { t } = useTranslation();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<keyof typeof messages | null>(null);
  const [done, setDone] = useState(false);
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaReset, setCaptchaReset] = useState(0);

  function open() {
    setCurrent('');
    setNext('');
    setConfirm('');
    setError(null);
    setDone(false);
    setCaptchaReset((value) => value + 1);
    dialog.current?.showModal();
  }
  useImperativeHandle(ref, () => ({ open }));

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || pending) return;
    if (next.length < minPasswordLength) return setError('short');
    if (next !== confirm) return setError('mismatch');
    if (next === current) return setError('unchanged');
    setPending(true);
    setError(null);
    const check = await supabase.auth.signInWithPassword({
      email,
      password: current,
      ...(turnstileSiteKey ? { options: { captchaToken } } : {}),
    });
    if (check.error) {
      setError(check.error.code === 'invalid_credentials' ? 'wrong' : 'error');
    } else {
      const { error } = await supabase.auth.updateUser({ password: next });
      if (!error) setDone(true);
      else setError(error.code === 'weak_password' ? 'weak' : 'error');
    }
    if (turnstileSiteKey) setCaptchaReset((value) => value + 1);
    setPending(false);
  }

  return (
    <dialog
      ref={dialog}
      className="save-style-dialog password-dialog"
      aria-labelledby={`${id}-title`}
    >
      <header className="panel-heading">
        <h2 id={`${id}-title`}>{t('Change password')}</h2>
        <button
          className="icon-button close-button"
          aria-label={t('Close')}
          onClick={() => dialog.current?.close()}
        >
          <Icon name="close" size="24" className="w200" />
        </button>
      </header>
      {done ? (
        <>
          <p role="status">{t('Password changed.')}</p>
          <div className="save-style-actions">
            <button className="primary" type="button" onClick={() => dialog.current?.close()}>
              {t('OK')}
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={(event) => void save(event)}>
          {/* The same floating-label fields as the sign-in screens. */}
          <div className="field">
            <label htmlFor={`${id}-current`}>{t('Current password')}</label>
            <input
              id={`${id}-current`}
              type="password"
              autoComplete="current-password"
              placeholder=" "
              required
              value={current}
              aria-invalid={error === 'wrong'}
              onChange={(event) => setCurrent(event.currentTarget.value)}
            />
          </div>
          <div className="field">
            <label htmlFor={`${id}-new`}>{t('New password')}</label>
            <input
              id={`${id}-new`}
              type="password"
              autoComplete="new-password"
              placeholder={t('{{min}}+ characters', { min: minPasswordLength })}
              required
              value={next}
              aria-invalid={error === 'short' || error === 'weak' || error === 'unchanged'}
              onChange={(event) => setNext(event.currentTarget.value)}
            />
          </div>
          <div className="field">
            <label htmlFor={`${id}-confirm`}>{t('Confirm new password')}</label>
            <input
              id={`${id}-confirm`}
              type="password"
              autoComplete="new-password"
              placeholder=" "
              required
              value={confirm}
              aria-invalid={error === 'mismatch'}
              onChange={(event) => setConfirm(event.currentTarget.value)}
            />
          </div>
          {turnstileSiteKey && <Turnstile onToken={setCaptchaToken} resetKey={captchaReset} />}
          <div className="save-style-actions">
            <button
              className="primary"
              type="submit"
              disabled={pending || Boolean(turnstileSiteKey && !captchaToken)}
            >
              {t(pending ? 'Saving…' : 'Change password')}
            </button>
          </div>
          {error && <p role="alert">{t(messages[error], { min: minPasswordLength })}</p>}
        </form>
      )}
    </dialog>
  );
});

export default PasswordDialog;
