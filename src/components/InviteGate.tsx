import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../utils/supabase';
import {
  clearSavedInviteCode,
  inviteCodeMaxLength,
  inviteCodePattern,
  isInviteResult,
  normalizeInviteCode,
  savedInviteCode,
} from '../utils/invite';
import LanguageMenu from './LanguageMenu';
import Logo from './Logo';

const messages = {
  invalid: 'This invite code is not valid or has been used up.',
  limited: 'Too many attempts. Try again in an hour.',
  error: 'Could not check the invite code. Try again.',
  check: 'Could not check your invitation.',
} as const;

interface Props {
  email: string;
  // The membership lookup failed, so offer a retry before asking for a code.
  checkFailed: boolean;
  retryCheck: () => void;
  joined: () => void;
}

export default function InviteGate({ email, checkFailed, retryCheck, joined }: Props) {
  const { t } = useTranslation();
  const [code, setCode] = useState(savedInviteCode);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<keyof typeof messages | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const entered = normalizeInviteCode(code);
  // A code from an invite link joins automatically once, right after sign-in.
  const autoRedeemed = useRef(false);
  useEffect(() => {
    if (autoRedeemed.current || checkFailed || !savedInviteCode()) return;
    autoRedeemed.current = true;
    void redeem(normalizeInviteCode(savedInviteCode()));
    // Runs once for the stored code; later attempts come from the form.
  }, [checkFailed]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void redeem(entered);
  }

  async function redeem(entered: string) {
    if (!supabase || pending) return;
    if (!inviteCodePattern.test(entered)) {
      setError('invalid');
      return;
    }
    setPending(true);
    setError(null);
    try {
      const { data, error } = await supabase.rpc('redeem_invite_code', { entered_code: entered });
      if (error || !isInviteResult(data)) throw error;
      if (data === 'joined' || data === 'member') {
        clearSavedInviteCode();
        joined();
        return;
      }
      // A link code that no longer works is cleared so the form starts empty next time.
      clearSavedInviteCode();
      setError(data);
    } catch {
      setError('error');
    }
    setPending(false);
  }

  async function signOut() {
    if (!supabase || signingOut) return;
    setSigningOut(true);
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) setSigningOut(false);
  }

  return (
    <main className="auth-page">
      <div className="auth-panel">
        <div className="auth-toolbar">
          <button className="auth-back" disabled={signingOut} onClick={() => void signOut()}>
            {t('Sign out')}
          </button>
          <LanguageMenu />
        </div>
        <section className="auth-card" aria-labelledby="invite-title">
          <header className="auth-heading">
            <Logo />
            <h1 id="invite-title">Art Recipe</h1>
            <p>{t('Art Recipe is invite-only. Enter your invite code to start.')}</p>
          </header>
          {checkFailed ? (
            <>
              <p role="alert">{t(messages.check)}</p>
              <button className="primary" type="button" onClick={retryCheck}>
                {t('Try again')}
              </button>
            </>
          ) : (
            <form onSubmit={submit}>
              <label htmlFor="invite-code">{t('Invite code')}</label>
              <input
                id="invite-code"
                value={code}
                maxLength={inviteCodeMaxLength}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-invalid={error === 'invalid'}
                onChange={(event) => {
                  setCode(event.currentTarget.value);
                  setError(null);
                }}
              />
              <button className="primary" type="submit" disabled={!entered || pending}>
                {t(pending ? 'Checking…' : 'Join')}
              </button>
            </form>
          )}
          {error && <p role="alert">{t(messages[error])}</p>}
          {email && <p className="auth-sent">{t('Signed in as {{email}}', { email })}</p>}
        </section>
      </div>
    </main>
  );
}
