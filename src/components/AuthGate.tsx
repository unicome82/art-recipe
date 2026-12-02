import { filenamePrefix } from '../utils/imageName';
import googleLogo from '../assets/google-logo.svg';
import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { useTranslation } from 'react-i18next';
import { authRedirect, supabase } from '../utils/supabase';
import LanguageMenu from './LanguageMenu';
import Turnstile, { turnstileSiteKey } from './Turnstile';
import Logo from './Logo';
import InviteGate from './InviteGate';
import { clearSavedInviteCode, savedInviteCode, takeInviteFromAddress } from '../utils/invite';
import { loadFreshChunk } from '../utils/reloadOnStaleChunk';
import type { SignInAction } from '../App';

const App = lazy(() => loadFreshChunk(() => import('../App')));

// Read before the session restores so the gallery address never keeps the code.
const invitedByLink = takeInviteFromAddress();

const signInKey = 'my-studio-sign-in-action';
// The screen's address before sign-in; the auth redirect returns to the bare site address.
const returnKey = 'my-studio-sign-in-return';

function restoreAddress() {
  try {
    const search = sessionStorage.getItem(returnKey);
    sessionStorage.removeItem(returnKey);
    if (search === null) return;
    const url = new URL(window.location.href);
    for (const [key, value] of new URLSearchParams(search)) url.searchParams.set(key, value);
    window.history.replaceState(window.history.state, '', url);
  } catch {
    // Storage may be unavailable; the gallery opens at its default screen.
  }
}

function savedAction(): SignInAction | null {
  try {
    const action = JSON.parse(sessionStorage.getItem(signInKey) ?? 'null');
    if (['builder', 'favorites', 'prompts', 'upload', 'account'].includes(action)) return action;
    if (typeof action?.favoriteId === 'string') return { favoriteId: action.favoriteId };
  } catch {
    // Storage may be unavailable.
  }
  return null;
}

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
  // Optional: accounts that set a password sign in with it instead of an emailed link.
  const [password, setPassword] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [pending, setPending] = useState<'email' | 'google' | null>(null);
  const [error, setError] = useState('');
  const [loginAction, setLoginAction] = useState(savedAction);
  // A failed email link keeps the sign-in page open so a new link can be requested here.
  const [linkFailed, setLinkFailed] = useState(false);
  // Email links need a fresh bot check each time when a Turnstile site key is configured.
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaReset, setCaptchaReset] = useState(0);
  // Turnstile loads only once email sign-in starts, so Google sign-in and browsing never run it.
  const [captchaStarted, setCaptchaStarted] = useState(false);
  // Signed-in accounts need a redeemed invite before the gallery opens.
  const [membership, setMembership] = useState<{
    userId: string;
    state: 'member' | 'suspended' | 'guest' | 'error';
  } | null>(null);
  const [membershipCheck, setMembershipCheck] = useState(0);
  // A signed-out visit from an invite link opens sign-in with the invitation shown.
  const [invitePrompt, setInvitePrompt] = useState(invitedByLink);
  const [inviteCopied, setInviteCopied] = useState(false);
  const inviteCode = invitePrompt ? savedInviteCode() : '';

  // The code joins automatically after sign-in here; it is shown in case sign-in finishes
  // in another browser or app, where the code has to be typed in.
  async function copyInviteCode() {
    try {
      await navigator.clipboard.writeText(inviteCode);
      setInviteCopied(true);
      window.setTimeout(() => setInviteCopied(false), 2000);
    } catch {
      // The code stays on screen to copy by hand.
    }
  }
  const userId = session?.user.id;

  function showLogin(action: SignInAction | null) {
    if (!action) setInvitePrompt(false);
    setLoginAction(action);
    setLinkFailed(false);
    setError('');
    try {
      if (action) {
        sessionStorage.setItem(signInKey, JSON.stringify(action));
        sessionStorage.setItem(returnKey, window.location.search);
      } else {
        sessionStorage.removeItem(signInKey);
        sessionStorage.removeItem(returnKey);
      }
    } catch {
      // Continue with the current in-page login request.
    }
  }

  useEffect(() => {
    if (!supabase) return;
    const callbackError = callbackFailed();
    const callbackCode = new URLSearchParams(window.location.search).has('code');
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (next) restoreAddress();
      setSession(next);
      if (event === 'INITIAL_SESSION') {
        setLoading(false);
        if (!next && (callbackError || callbackCode)) {
          setLinkFailed(true);
          setError('The sign-in link could not be verified.');
          // Drop the used link parameters so a refresh does not retry them.
          window.history.replaceState(null, '', authRedirect());
        }
      }
      if (event === 'SIGNED_IN') {
        setError('');
        setSentTo('');
        setPending(null);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client || !userId) return;
    let active = true;
    void client.rpc('studio_membership').then(({ data, error }) => {
      if (!active) return;
      const state =
        error || (data !== 'member' && data !== 'suspended' && data !== 'guest') ? 'error' : data;
      // A member who opens an invite link has nothing to redeem.
      if (state === 'member') clearSavedInviteCode();
      setMembership({ userId, state });
    });
    return () => {
      active = false;
    };
  }, [userId, membershipCheck]);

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
      if (password) {
        const { error } = await supabase.auth.signInWithPassword({
          email: address,
          password,
          ...(turnstileSiteKey ? { options: { captchaToken } } : {}),
        });
        if (error) {
          setError(
            error.code === 'invalid_credentials'
              ? 'The email or password is incorrect. Leave the password empty to get a sign-in link.'
              : 'Could not sign in. Try again.',
          );
        } else setPassword('');
      } else {
        const { error } = await supabase.auth.signInWithOtp({
          email: address,
          options: {
            emailRedirectTo: authRedirect(),
            ...(turnstileSiteKey ? { captchaToken } : {}),
          },
        });
        if (error) throw error;
        setSentTo(address);
      }
    } catch {
      setError(
        method === 'email' ? 'Could not send a sign-in link.' : 'Could not start Google sign-in.',
      );
    }
    if (method === 'email' && turnstileSiteKey) setCaptchaReset((value) => value + 1);
    setPending(null);
  }

  const opening = (
    <p className="auth-loading" role="status">
      {t('Opening your gallery…')}
    </p>
  );
  // Wait for the stored session so the gallery restores signed-in screens from the address.
  if (loading) return opening;
  if (session && membership?.userId !== session.user.id) return opening;
  if (session && membership?.state !== 'member') {
    return (
      <InviteGate
        email={session.user.email ?? ''}
        checkFailed={membership?.state === 'error'}
        suspended={membership?.state === 'suspended'}
        retryCheck={() => {
          setMembership(null);
          setMembershipCheck((value) => value + 1);
        }}
        joined={() => setMembership({ userId: session.user.id, state: 'member' })}
      />
    );
  }
  if (session || (!loginAction && !linkFailed && !error && !invitePrompt)) {
    return (
      <Suspense fallback={opening}>
        <App
          key={session?.user.id ?? 'public'}
          userId={session?.user.id}
          email={session?.user.email ?? ''}
          uploadPrefix={filenamePrefix(session?.user.user_metadata.filename_prefix)}
          avatarUrl={session ? googleAvatar(session.user) : undefined}
          paid={session?.user.app_metadata.plan === 'paid'}
          initialAction={loginAction}
          signIn={showLogin}
          onInitialActionHandled={() => showLogin(null)}
        />
      </Suspense>
    );
  }

  return (
    <main className="auth-page">
      <div className="auth-panel">
        <div className="auth-toolbar">
          <button className="auth-back" onClick={() => showLogin(null)}>
            {t('Back to gallery')}
          </button>
          <LanguageMenu />
        </div>
        <section className="auth-card" aria-labelledby="auth-title">
          <header className="auth-heading">
            <Logo />
            <h1 id="auth-title">Art Recipe</h1>
            {!loading && supabase && (
              <p>
                {t(
                  invitePrompt
                    ? 'You are invited to Art Recipe. Sign in to join.'
                    : 'Sign in to your private gallery.',
                )}
              </p>
            )}
          </header>
          {inviteCode && (
            <div className="auth-invite">
              <div>
                <span>{t('Invite code')}</span>
                <strong>{inviteCode}</strong>
                <button className="secondary" type="button" onClick={() => void copyInviteCode()}>
                  {t(inviteCopied ? 'Copied' : 'Copy')}
                </button>
              </div>
              <p>{t('Signing in from another browser or app? Enter this code there.')}</p>
            </div>
          )}
          {loading ? (
            <p role="status">{t('Restoring your session…')}</p>
          ) : !supabase ? (
            <p>{t('Sign-in setup is required.')}</p>
          ) : (
            <>
              <button
                className="secondary auth-google"
                disabled={Boolean(pending)}
                onClick={() => void signIn('google')}
              >
                <img src={googleLogo} alt="" width="20" height="20" />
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
                  onFocus={() => setCaptchaStarted(true)}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setCaptchaStarted(true);
                  }}
                />
                <label htmlFor="auth-password">{t('Password (if you set one)')}</label>
                <input
                  id="auth-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  aria-describedby="auth-password-help"
                  onChange={(event) => setPassword(event.target.value)}
                />
                <p id="auth-password-help" className="auth-hint">
                  {t('Leave it empty to get a sign-in link by email.')}
                </p>
                {turnstileSiteKey && captchaStarted && (
                  <Turnstile onToken={setCaptchaToken} resetKey={captchaReset} />
                )}
                <button
                  className="primary"
                  disabled={
                    !email.trim() || Boolean(pending) || Boolean(turnstileSiteKey && !captchaToken)
                  }
                  type="submit"
                >
                  {t(
                    password
                      ? pending === 'email'
                        ? 'Signing in…'
                        : 'Sign in'
                      : pending === 'email'
                        ? 'Sending link…'
                        : 'Send sign-in link',
                  )}
                </button>
              </form>
              {sentTo && (
                <p className="auth-sent" role="status">
                  {t('We sent a sign-in link to {{email}}. Open it in this browser.', {
                    email: sentTo,
                  })}
                </p>
              )}
              {error && <p role="alert">{t(error)}</p>}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
