import { filenamePrefix } from '../utils/imageName';
import googleLogo from '../assets/google-logo.svg';
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { useTranslation } from 'react-i18next';
import { authRedirect, supabase } from '../utils/supabase';
import Turnstile, { turnstileSiteKey } from './Turnstile';
import AuthScreen from './AuthScreen';
import { LoadingMark } from './Logo';
import Toast from './Toast';
import InviteGate from './InviteGate';
import PasswordReset from './PasswordReset';
import WelcomeDialog from './WelcomeDialog';
import '../utils/revealAlerts';
import '../utils/sheetDialogs';
import { clearSavedInviteCode, savedInviteCode, takeInviteFromAddress } from '../utils/invite';
import { minPasswordLength } from '../utils/password';
import { looksLikeEmail } from '../utils/email';
import { loadFreshChunk } from '../utils/reloadOnStaleChunk';
import { prefetchPublicGallery } from '../utils/publicRequests';
import type { SignInAction } from '../App';

// Start loading the gallery code now, alongside the session and membership checks.
const appModule = loadFreshChunk(() => import('../App'));
const App = lazy(() => appModule);

// Read before the session restores so the gallery address never keeps the code.
const invitedByLink = takeInviteFromAddress();

const signInKey = 'my-studio-sign-in-action';
// The screen's address before sign-in; the auth redirect returns to the bare site address.
const returnKey = 'my-studio-sign-in-return';
// Set when a reset link is requested; the link only works in the browser that asked for it.
const resetKey = 'my-studio-password-reset';
// Kept for the tab while a reset link's session waits for a new password, so a reload
// returns to the new password screen instead of opening the gallery.
const recoveringKey = 'my-studio-recovering';

function setRecoveringFlag(on: boolean) {
  try {
    if (on) sessionStorage.setItem(recoveringKey, '1');
    else sessionStorage.removeItem(recoveringKey);
  } catch {
    // Without storage a reload during the reset may open the gallery signed in.
  }
}

function recoveringFlag() {
  try {
    return sessionStorage.getItem(recoveringKey) !== null;
  } catch {
    return false;
  }
}

type Mode = 'signin' | 'signup' | 'reset';

interface AuthEntry {
  mode: Mode;
  action: SignInAction | null;
  invited: boolean;
}

// Which fields an error message points at, so they show the error border.
const errorFields = {
  email: [
    'The email or password is incorrect.',
    'This email already has an account. Sign in instead.',
    'Confirm your email first. Open the link in the confirmation email.',
  ],
  password: [
    'The email or password is incorrect.',
    'Use at least {{min}} characters.',
    'Choose a stronger password.',
  ],
  confirm: ['The passwords do not match.'],
};
// Waiting time before the same email can be sent again.
const resendSeconds = 60;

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

function rememberLoginAction(action: SignInAction | null) {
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

function callbackFailed() {
  const url = new URL(window.location.href);
  return [url.searchParams, new URLSearchParams(url.hash.slice(1))].some(
    (params) => params.has('error') || params.has('error_code'),
  );
}

function takeResetRequest() {
  try {
    const requested = localStorage.getItem(resetKey) !== null;
    localStorage.removeItem(resetKey);
    return requested;
  } catch {
    return false;
  }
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
  // People arriving from an invite link most likely need an account first.
  const [mode, setMode] = useState<Mode>(() =>
    invitedByLink ? 'signup' : (window.history.state?.authEntry?.mode ?? 'signin'),
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [sent, setSent] = useState<{
    kind: 'confirm' | 'reset';
    email: string;
  } | null>(null);
  const [pending, setPending] = useState<'email' | 'google' | null>(null);
  const formVersion = useRef(0);
  const [error, setError] = useState('');
  const [loginAction, setLoginAction] = useState(savedAction);
  // A failed email link keeps the sign-in page open with an explanation.
  const [linkFailed, setLinkFailed] = useState(false);
  // A reset link opened in this browser asks for a new password before anything else.
  const [recovering, setRecovering] = useState(recoveringFlag);
  // A newly joined member is greeted once before the gallery.
  const [welcome, setWelcome] = useState(false);
  // After a password reset the sign-in page stays open until the person leaves it.
  const [afterReset, setAfterReset] = useState(false);
  // A saved new password is confirmed on its own screen before the sign-in form.
  const [resetDone, setResetDone] = useState(false);
  // Email forms need a fresh bot check each time when a Turnstile site key is configured.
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
  const [invitePrompt, setInvitePrompt] = useState(
    () => invitedByLink || window.history.state?.authEntry?.invited === true,
  );
  // The link's code is checked before sign-up shows; a code that no longer works never does.
  const [inviteChecked, setInviteChecked] = useState(!invitedByLink);
  // A link whose code no longer works shows only a notice, with no sign-in form.
  const [inviteInvalid, setInviteInvalid] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  const inviteCode = invitePrompt ? savedInviteCode() : '';

  // Email sign-ups carry the code in the account, so confirming in any browser still joins.
  // The code stays on screen for Google sign-in finished in another browser or app.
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
    setInviteInvalid(false);
    setAfterReset(false);
    setResetDone(false);
    setLoginAction(action);
    setLinkFailed(false);
    // Each visit opens on sign in, not a form left over from earlier in this tab.
    switchMode(action && invitePrompt ? 'signup' : 'signin');
    if (!session && (action || loginAction || invitePrompt || afterReset || linkFailed)) {
      const state = window.history.state;
      if (!action && !state?.authEntry) {
        const authEntry: AuthEntry = { mode, action: loginAction, invited: invitePrompt };
        window.history.replaceState({ ...state, authEntry }, '');
      }
      const authEntry = action
        ? { mode: invitePrompt ? 'signup' : 'signin', action, invited: invitePrompt }
        : null;
      window.history.pushState({ ...state, authEntry }, '');
    }
    rememberLoginAction(action);
  }

  // A sent email can go again after a short wait, so repeated taps do not flood the inbox.
  const [cooldown, setCooldown] = useState(0);
  const [resent, setResent] = useState(0);
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  function markSent(kind: 'confirm' | 'reset', address: string) {
    setSent({ kind, email: address });
    setCooldown(resendSeconds);
  }

  async function resend() {
    if (!supabase || !sent || pending) return;
    const captcha = turnstileSiteKey ? { captchaToken } : {};
    setPending('email');
    setError('');
    const { error } =
      sent.kind === 'confirm'
        ? await supabase.auth.resend({
            type: 'signup',
            email: sent.email,
            options: { emailRedirectTo: authRedirect(), ...captcha },
          })
        : await supabase.auth.resetPasswordForEmail(sent.email, {
            redirectTo: authRedirect(),
            ...captcha,
          });
    if (error) setError('Could not send the email again. Try again.');
    else {
      if (sent.kind === 'reset') {
        try {
          localStorage.setItem(resetKey, '1');
        } catch {
          // The reset link still signs in; the new password can be set from the account menu.
        }
      }
      setResent((value) => value + 1);
      setCooldown(resendSeconds);
    }
    if (turnstileSiteKey) setCaptchaReset((value) => value + 1);
    setPending(null);
  }

  const switchMode = useCallback((next: Mode) => {
    formVersion.current += 1;
    setMode(next);
    setError('');
    setSent(null);
    setPassword('');
    setPasswordConfirm('');
  }, []);

  function navigateAuth(next: Mode) {
    const entry: AuthEntry = { mode, action: loginAction, invited: invitePrompt };
    const state = window.history.state;
    if (!state?.authEntry) window.history.replaceState({ ...state, authEntry: entry }, '');
    window.history.pushState({ ...state, authEntry: { ...entry, mode: next } }, '');
    switchMode(next);
  }

  useEffect(() => {
    if (session) return;
    function restoreAuth(event: PopStateEvent) {
      const entry = event.state?.authEntry as AuthEntry | null | undefined;
      // Unrelated gallery entries do not change an auth callback or invite in progress.
      if (!entry && !loginAction && !invitePrompt && !afterReset && !linkFailed) return;
      setLoginAction(entry?.action ?? null);
      rememberLoginAction(entry?.action ?? null);
      setInvitePrompt(entry?.invited ?? false);
      setInviteInvalid(false);
      setLinkFailed(false);
      setResetDone(false);
      setAfterReset(Boolean(entry && !entry.action && !entry.invited));
      switchMode(entry?.mode ?? 'signin');
    }
    window.addEventListener('popstate', restoreAuth);
    return () => window.removeEventListener('popstate', restoreAuth);
  }, [session, loginAction, invitePrompt, afterReset, linkFailed, switchMode]);

  useEffect(() => {
    if (!supabase) return;
    const callbackError = callbackFailed();
    const callbackCode = new URLSearchParams(window.location.search).has('code');
    // Only the session the reset link opens asks for a new password, not later sign-ins.
    let resetPending = callbackCode && takeResetRequest();
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (next) {
        restoreAddress();
        setInviteInvalid(false);
        setAfterReset(false);
        setResetDone(false);
      }
      setSession(next);
      if (event === 'PASSWORD_RECOVERY' || (next && resetPending)) {
        resetPending = false;
        setRecoveringFlag(true);
        setRecovering(true);
      }
      if (!next) {
        setRecoveringFlag(false);
        setRecovering(false);
      }
      if (event === 'INITIAL_SESSION') {
        setLoading(false);
        // The gallery list does not wait for the membership check or the gallery code.
        // Deferred: Supabase calls inside this callback can wait on the auth lock.
        if (!recoveringFlag() && !resetPending)
          window.setTimeout(() => prefetchPublicGallery(next?.user.id));
        if (!next && (callbackError || callbackCode)) {
          setLinkFailed(true);
          setMode('signin');
          setError(
            'This link could not sign you in here. If you just confirmed your email, sign in with your email and password.',
          );
          // Drop the used link parameters so a refresh does not retry them.
          window.history.replaceState(null, '', authRedirect());
        }
      }
      if (event === 'SIGNED_IN') {
        setError('');
        setSent(null);
        setPending(null);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client || !invitedByLink) return;
    void client
      .rpc('invite_code_valid', { entered_code: savedInviteCode() })
      .then(({ data, error }) => {
        // If the check itself fails, sign-up stays open; the server still refuses bad codes.
        if (!error && data === false) {
          clearSavedInviteCode();
          setInvitePrompt(false);
          setMode('signin');
          setInviteInvalid(true);
        }
        setInviteChecked(true);
      });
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

  async function signInWithGoogle() {
    if (!supabase || pending) return;
    setError('');
    setPending('google');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: authRedirect() },
    });
    if (error) {
      setError('Could not start Google sign-in.');
      setPending(null);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || pending) return;
    const address = email.trim();
    const captcha = turnstileSiteKey ? { captchaToken } : {};
    setError('');
    setSent(null);
    if (mode === 'signup') {
      if (password.length < minPasswordLength) {
        setError('Use at least {{min}} characters.');
        return;
      }
      if (password !== passwordConfirm) {
        setError('The passwords do not match.');
        return;
      }
    }
    const version = formVersion.current;
    setPending('email');
    if (mode === 'signin') {
      const { error } = await supabase.auth.signInWithPassword({
        email: address,
        password,
        ...(turnstileSiteKey ? { options: captcha } : {}),
      });
      if (error && version === formVersion.current)
        setError(
          error.code === 'invalid_credentials'
            ? 'The email or password is incorrect.'
            : error.code === 'email_not_confirmed'
              ? 'Confirm your email first. Open the link in the confirmation email.'
              : 'Could not sign in. Try again.',
        );
    } else if (mode === 'signup') {
      const { data, error } = await supabase.auth.signUp({
        email: address,
        password,
        options: {
          emailRedirectTo: authRedirect(),
          ...(inviteCode ? { data: { invite_code: inviteCode } } : {}),
          ...captcha,
        },
      });
      if (version !== formVersion.current) {
        setPending(null);
        return;
      }
      if (error)
        setError(
          error.code === 'weak_password'
            ? 'Choose a stronger password.'
            : error.message?.includes('invite_required')
              ? 'Sign-up needs a valid invite link. Ask for a new invite.'
              : error.code === 'user_already_exists'
                ? 'This email already has an account. Sign in instead.'
                : 'Could not create the account. Try again.',
        );
      // An existing confirmed email comes back as a user without identities.
      else if (data.user && data.user.identities?.length === 0)
        setError('This email already has an account. Sign in instead.');
      else if (!data.session) markSent('confirm', address);
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(address, {
        redirectTo: authRedirect(),
        ...captcha,
      });
      if (error) {
        if (version === formVersion.current) setError('Could not send the reset link. Try again.');
      } else {
        try {
          localStorage.setItem(resetKey, '1');
        } catch {
          // The reset link still signs in; the new password can be set from the account menu.
        }
        if (version === formVersion.current) markSent('reset', address);
      }
    }
    if (turnstileSiteKey) setCaptchaReset((value) => value + 1);
    setPending(null);
  }

  // The same spinning mark as the gallery's first load, so the two waits read as one.
  const opening = <LoadingMark label={t('Loading gallery…')} screen />;
  // Wait for the stored session so the gallery restores signed-in screens from the address.
  if (loading || (!session && !inviteChecked)) return opening;
  // The reset ends signed out either way: a new password means signing in with it.
  if (session && recovering)
    return (
      <PasswordReset
        finish={async (changed) => {
          setAfterReset(true);
          setResetDone(changed);
          setSent(null);
          await supabase?.auth.signOut({ scope: 'local' });
        }}
      />
    );
  if (session && membership?.userId !== session.user.id) return opening;
  if (session && membership?.state !== 'member') {
    const metadataCode = session.user.user_metadata?.invite_code;
    return (
      <InviteGate
        email={session.user.email ?? ''}
        accountCode={typeof metadataCode === 'string' ? metadataCode : ''}
        checkFailed={membership?.state === 'error'}
        suspended={membership?.state === 'suspended'}
        emailAccount={Boolean(
          session.user.identities?.some((identity) => identity.provider === 'email'),
        )}
        retryCheck={() => {
          setMembership(null);
          setMembershipCheck((value) => value + 1);
        }}
        joined={(newMember) => {
          if (newMember) setWelcome(true);
          setMembership({ userId: session.user.id, state: 'member' });
        }}
      />
    );
  }
  if (!session && resetDone) {
    return (
      <AuthScreen
        back={{ label: t('Back to gallery'), onClick: () => showLogin(null) }}
        status={{ icon: 'check_circle' }}
        title={t('Your password has been changed')}
      >
        <button className="primary" type="button" onClick={() => setResetDone(false)}>
          {t('Back to sign in')}
        </button>
      </AuthScreen>
    );
  }
  if (!session && inviteInvalid) {
    return (
      <AuthScreen
        back={{ label: t('Back to gallery'), onClick: () => showLogin(null) }}
        status={{ icon: 'error', error: true }}
        title={t('This invite link is no longer valid. Ask for a new invite.')}
      />
    );
  }
  if (session || (!loginAction && !linkFailed && !error && !invitePrompt && !afterReset)) {
    return (
      <>
        {welcome && session && <WelcomeDialog close={() => setWelcome(false)} />}
        <Suspense fallback={opening}>
          <App
            key={session?.user.id ?? 'public'}
            userId={session?.user.id}
            email={session?.user.email ?? ''}
            uploadPrefix={filenamePrefix(session?.user.user_metadata?.filename_prefix)}
            avatarUrl={session ? googleAvatar(session.user) : undefined}
            paid={session?.user.app_metadata.plan === 'paid'}
            emailLogin={Boolean(
              session?.user.identities?.some((identity) => identity.provider === 'email'),
            )}
            initialAction={loginAction}
            signIn={showLogin}
            onInitialActionHandled={() => showLogin(null)}
          />
        </Suspense>
      </>
    );
  }

  const submitLabel = {
    signin: pending === 'email' ? 'Signing in…' : 'Sign in',
    signup: pending === 'email' ? 'Creating account…' : 'Create account',
    reset: pending === 'email' ? 'Sending link…' : 'Send reset link',
  }[mode];
  const toGallery = { label: t('Back to gallery'), onClick: () => showLogin(null) };
  const invalid = (field: keyof typeof errorFields) => errorFields[field].includes(error);
  const alert = error && <p role="alert">{t(error, { min: minPasswordLength })}</p>;

  if (!supabase)
    return (
      <AuthScreen
        back={toGallery}
        title={t('Sign in')}
        description={t('Sign-in setup is required.')}
      />
    );

  // After an email goes out the form gives way to one clear next step.
  if (sent)
    return (
      <AuthScreen
        back={toGallery}
        status={{ icon: 'mail' }}
        title={t('Check your email')}
        description={t(
          sent.kind === 'confirm'
            ? 'We sent a confirmation email to {{email}}. Open the link to finish joining. If it opens in another browser, sign in there with your email and password.'
            : 'We sent a password reset link to {{email}}. Open it in this browser.',
          { email: sent.email },
        )}
      >
        <div className="auth-actions">
          {turnstileSiteKey && <Turnstile onToken={setCaptchaToken} resetKey={captchaReset} />}
          <button
            className="secondary"
            type="button"
            disabled={
              cooldown > 0 || Boolean(pending) || Boolean(turnstileSiteKey && !captchaToken)
            }
            onClick={() => void resend()}
          >
            {cooldown > 0
              ? t('Resend in {{seconds}}s', { seconds: cooldown })
              : t(pending ? 'Sending link…' : 'Resend email')}
          </button>
          {alert}
          <button className="auth-link" type="button" onClick={() => switchMode(mode)}>
            {t('Use a different email')}
          </button>
        </div>
        {resent > 0 && <Toast key={resent} message={t('Email sent again.')} />}
      </AuthScreen>
    );

  return (
    <AuthScreen
      entryForm
      back={
        mode === 'reset'
          ? {
              label: t('Back to sign in'),
              onClick: () => {
                if (window.history.state?.authEntry?.mode === 'reset') window.history.back();
                else switchMode('signin');
              },
            }
          : { ...toGallery, label: mode === 'signup' ? t('Browse the gallery') : toGallery.label }
      }
      title={mode === 'reset' ? t('Find password') : undefined}
      description={
        mode === 'signup'
          ? t('You are invited to Art Recipe. Create an account to join.')
          : mode === 'reset'
            ? t('Enter your email. We will send a link to set a new password.')
            : invitePrompt
              ? undefined
              : t('Joining is by invitation only. Open the invite link you received to sign up.')
      }
    >
      {inviteCode && mode === 'signup' && (
        <div className="auth-invite">
          <span>{t('Invite code')}</span>
          <strong>{inviteCode}</strong>
          <button className="secondary" type="button" onClick={() => void copyInviteCode()}>
            {t(inviteCopied ? 'Copied' : 'Copy')}
          </button>
        </div>
      )}
      {mode !== 'reset' && (
        <>
          <button
            className="secondary auth-google auth-main"
            disabled={Boolean(pending)}
            onClick={() => void signInWithGoogle()}
          >
            <img src={googleLogo} alt="" width="20" height="20" />
            {t(pending === 'google' ? 'Opening Google…' : 'Continue with Google')}
          </button>
          <div className="auth-divider">
            {t(mode === 'signup' ? 'Or sign up with email' : 'Or use email')}
          </div>
        </>
      )}
      <form onSubmit={(event) => void submit(event)}>
        <div className="field">
          <label htmlFor="auth-email">{t('Email address')}</label>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            placeholder=" "
            required
            value={email}
            aria-invalid={invalid('email')}
            onFocus={() => setCaptchaStarted(true)}
            onChange={(event) => {
              setEmail(event.target.value);
              setCaptchaStarted(true);
            }}
          />
        </div>
        {mode !== 'reset' && (
          <>
            <div className="field">
              <label htmlFor="auth-password">{t('Password')}</label>
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                placeholder={
                  mode === 'signup' ? t('{{min}}+ characters', { min: minPasswordLength }) : ' '
                }
                required
                value={password}
                aria-invalid={invalid('password')}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
          </>
        )}
        {mode === 'signup' && (
          <>
            <div className="field">
              <label htmlFor="auth-password-confirm">{t('Confirm password')}</label>
              <input
                id="auth-password-confirm"
                type="password"
                autoComplete="new-password"
                placeholder=" "
                required
                value={passwordConfirm}
                aria-invalid={invalid('confirm')}
                onChange={(event) => setPasswordConfirm(event.target.value)}
              />
            </div>
          </>
        )}
        {turnstileSiteKey && captchaStarted && (
          <Turnstile onToken={setCaptchaToken} resetKey={captchaReset} />
        )}
        <button
          className="primary auth-main"
          disabled={
            !looksLikeEmail(email) || Boolean(pending) || Boolean(turnstileSiteKey && !captchaToken)
          }
          type="submit"
        >
          {t(submitLabel)}
        </button>
        {/* Errors sit right under the button that caused them. */}
        {alert}
      </form>
      {mode === 'signin' && (
        <button className="auth-link" type="button" onClick={() => navigateAuth('reset')}>
          {t('Forgot your password?')}
        </button>
      )}
      {invitePrompt && mode === 'signup' && (
        <button className="auth-link" type="button" onClick={() => navigateAuth('signin')}>
          {t('Already have an account?')}
        </button>
      )}
    </AuthScreen>
  );
}
