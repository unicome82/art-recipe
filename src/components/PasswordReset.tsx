import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../utils/supabase';
import { minPasswordLength } from '../utils/password';
import LanguageMenu from './LanguageMenu';
import Logo from './Logo';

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
    <main className="auth-page">
      <div className="auth-panel">
        <div className="auth-toolbar">
          <button
            className="auth-back"
            type="button"
            disabled={pending}
            onClick={() => {
              setPending(true);
              void finish(false);
            }}
          >
            {t('Cancel')}
          </button>
          <LanguageMenu />
        </div>
        <section className="auth-card" aria-labelledby="reset-title">
          <header className="auth-heading">
            <Logo />
            <h1 id="reset-title">Art Recipe</h1>
            <p>{t('Set a new password.')}</p>
          </header>
          <form onSubmit={(event) => void save(event)}>
            <label htmlFor="reset-password">{t('New password')}</label>
            <input
              id="reset-password"
              type="password"
              autoComplete="new-password"
              placeholder={t('{{min}}+ characters', { min: minPasswordLength })}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <label htmlFor="reset-password-confirm">{t('Confirm password')}</label>
            <input
              id="reset-password-confirm"
              type="password"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
            />
            <button className="primary" type="submit" disabled={pending}>
              {t(pending ? 'Saving…' : 'Save password')}
            </button>
          </form>
          {error && <p role="alert">{t(error, { min: minPasswordLength })}</p>}
        </section>
      </div>
    </main>
  );
}
