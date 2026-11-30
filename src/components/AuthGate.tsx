import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { useTranslation } from 'react-i18next';
import { authRedirect, supabase } from '../utils/supabase';
import LanguageMenu from './LanguageMenu';
import Logo from './Logo';

const App = lazy(() => import('../App'));

function callbackFailed() {
  const url = new URL(window.location.href);
  return [url.searchParams, new URLSearchParams(url.hash.slice(1))].some(
    (params) => params.has('error') || params.has('error_code'),
  );
}

function googleAvatar(user: User) {
  const identity = user.identities?.find((entry) => entry.provider === 'google');
  if (!identity && user.app_metadata.provider !== 'google') return undefined;
  const picture =
    identity?.identity_data?.avatar_url ??
    identity?.identity_data?.picture ??
    user.user_metadata.avatar_url ??
    user.user_metadata.picture;
  if (typeof picture !== 'string') return undefined;
  try {
    const url = new URL(picture);
    if (url.protocol === 'https:' && url.hostname.endsWith('.googleusercontent.com'))
      return url.href;
  } catch {
    return undefined;
  }
}

export default function AuthGate() {
  const { t } = useTranslation();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [pending, setPending] = useState<'email' | 'google' | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supabase) return;
    const callbackError = callbackFailed();
    const callbackCode = new URLSearchParams(window.location.search).has('code');
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === 'INITIAL_SESSION') {
        setLoading(false);
        if (!next && (callbackError || callbackCode))
          setError('The sign-in link could not be verified.');
      }
      if (event === 'SIGNED_IN') {
        setError('');
        setSentTo('');
        setPending(null);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function signIn(method: 'email' | 'google', event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!supabase || pending) return;
    setError('');
    setSentTo('');
    setPending(method);
    const address = email.trim();
    try {
      if (method === 'google') {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: authRedirect() },
        });
        if (error) throw error;
        return;
      }
      const { error } = await supabase.auth.signInWithOtp({
        email: address,
        options: { emailRedirectTo: authRedirect() },
      });
      if (error) throw error;
      setSentTo(address);
    } catch {
      setError(
        method === 'email' ? 'Could not send a sign-in link.' : 'Could not start Google sign-in.',
      );
    }
    setPending(null);
  }

  if (session) {
    return (
      <Suspense
        fallback={
          <p className="auth-page" role="status">
            {t('Opening your gallery…')}
          </p>
        }
      >
        <App
          key={session.user.id}
          userId={session.user.id}
          email={session.user.email ?? ''}
          avatarUrl={googleAvatar(session.user)}
          paid={session.user.app_metadata.plan === 'paid'}
        />
      </Suspense>
    );
  }

  return (
    <main className="auth-page">
      <div className="auth-language">
        <LanguageMenu />
      </div>
      <section className="auth-card" aria-labelledby="auth-title">
        <header className="auth-heading">
          <Logo />
          <h1 id="auth-title">My Studio</h1>
          {!loading && supabase && <p>{t('Sign in to your private gallery.')}</p>}
        </header>
        {loading ? (
          <p role="status">{t('Restoring your session…')}</p>
        ) : !supabase ? (
          <p>{t('Sign-in setup is required.')}</p>
        ) : (
          <>
            <button
              className="primary auth-google"
              disabled={Boolean(pending)}
              onClick={() => void signIn('google')}
            >
              {t(pending === 'google' ? 'Opening Google…' : 'Continue with Google')}
            </button>
            <div className="auth-divider">{t('Or use email')}</div>
            <form onSubmit={(event) => void signIn('email', event)}>
              <label htmlFor="auth-email">{t('Email address')}</label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <button className="secondary" disabled={Boolean(pending)} type="submit">
                {t(pending === 'email' ? 'Sending link…' : 'Send sign-in link')}
              </button>
            </form>
            {sentTo && (
              <p role="status">
                {t('We sent a sign-in link to {{email}}. Open it in this browser.', {
                  email: sentTo,
                })}
              </p>
            )}
            {error && <p role="alert">{t(error)}</p>}
          </>
        )}
      </section>
    </main>
  );
}
