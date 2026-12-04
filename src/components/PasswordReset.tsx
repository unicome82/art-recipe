import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../utils/supabase';
import { minPasswordLength } from '../utils/password';
import AuthScreen from './AuthScreen';

// Shown after a password reset link signs in. The link's session never opens the gallery:
// saving or cancelling signs out, and the new password is used to sign in.
export default function PasswordReset({ finish }: { finish: (changed: boolean) => Promise<void> }) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || pending) return;
    if (password.length < minPasswordLength) return setError('Use at least {{min}} characters.');
    if (password !== confirm) return setError('The passwords do not match.');
    setPending(true);
    setError('');
    const { error } = await supabase.auth.updateUser({ password });
    // Supabase refuses the current password as a new one; it is already set, so it counts.
    if (!error || error.code === 'same_password') return finish(true);
    setPending(false);
    setError(
      error.code === 'weak_password'
        ? 'Choose a stronger password.'
        : 'Could not save the password.',
    );
  }

  return (
    <AuthScreen
      back={{
        label: t('Back to sign in'),
        disabled: pending,
        onClick: () => {
          setPending(true);
          void finish(false);
        },
      }}
      title={t('Set a new password')}
    >
      <form onSubmit={(event) => void save(event)}>
        <div className="field">
          <label htmlFor="reset-password">{t('New password')}</label>
          <input
            id="reset-password"
            type="password"
            autoComplete="new-password"
            placeholder={t('{{min}}+ characters', { min: minPasswordLength })}
            required
            value={password}
            aria-invalid={
              error === 'Use at least {{min}} characters.' ||
              error === 'Choose a stronger password.'
            }
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="reset-password-confirm">{t('Confirm password')}</label>
          <input
            id="reset-password-confirm"
            type="password"
            autoComplete="new-password"
            placeholder=" "
            required
            value={confirm}
            aria-invalid={error === 'The passwords do not match.'}
            onChange={(event) => setConfirm(event.target.value)}
          />
        </div>
        <button className="primary" type="submit" disabled={pending}>
          {t(pending ? 'Saving…' : 'Save password')}
        </button>
        {error && <p role="alert">{t(error, { min: minPasswordLength })}</p>}
      </form>
    </AuthScreen>
  );
}
