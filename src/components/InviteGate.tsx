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
import AuthScreen from './AuthScreen';
import { adminEmail } from '../utils/contact';
import { deleteMyAccount } from '../utils/account';

const messages = {
  invalid: 'This invite code is not valid or has been used up.',
  limited: 'Too many attempts. Try again in an hour.',
  full: 'All member spots are taken.',
  error: 'Could not check the invite code. Try again.',
  check: 'Could not check your invitation.',
} as const;

interface Props {
  email: string;
  // The code saved in the account at email sign-up, so joining works in any browser.
  accountCode: string;
  // The membership lookup failed, so offer a retry before asking for a code.
  checkFailed: boolean;
  // The admin stopped this account; an invite code cannot lift it.
  suspended: boolean;
  // Email accounts are asked before leaving, since leaving deletes them.
  emailAccount: boolean;
  retryCheck: () => void;
  // True when this redeem made the account a member, so the gallery can greet it.
  joined: (newMember: boolean) => void;
}

export default function InviteGate({
  email,
  accountCode,
  checkFailed,
  suspended,
  emailAccount,
  retryCheck,
  joined,
}: Props) {
  const { t } = useTranslation();
  const [code, setCode] = useState(() => savedInviteCode() || accountCode);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<keyof typeof messages | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [leaveFailed, setLeaveFailed] = useState(false);
  const [stopped, setStopped] = useState(suspended);
  const entered = normalizeInviteCode(code);
  // A code from an invite link joins automatically once, right after sign-in.
  const autoRedeemed = useRef(false);
  useEffect(() => {
    const stored = savedInviteCode() || accountCode;
    if (autoRedeemed.current || checkFailed || stopped || !stored) return;
    autoRedeemed.current = true;
    void redeem(normalizeInviteCode(stored));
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
        joined(data === 'joined');
        return;
      }
      // A link code that no longer works is cleared so the form starts empty next time.
      clearSavedInviteCode();
      if (data === 'suspended') setStopped(true);
      else setError(data);
    } catch {
      setError('error');
    }
    setPending(false);
  }

  async function signOut() {
    if (!supabase || signingOut) return;
    // An email account cannot come back without a new invite, so it is asked first.
    if (
      !stopped &&
      emailAccount &&
      !window.confirm(t('Signing out deletes this account. Continue?'))
    )
      return;
    setSigningOut(true);
    // An account that never joined holds nothing, so leaving the invite screen removes it.
    // The server refuses for members and admins; a failure still signs out.
    if (!stopped) await supabase.rpc('delete_my_unjoined_account');
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) setSigningOut(false);
  }

  async function leave() {
    if (
      leaving ||
      !window.confirm(
        t('Delete this account? Your images and prompts are deleted and cannot be restored.'),
      )
    )
      return;
    setLeaving(true);
    setLeaveFailed(false);
    try {
      await deleteMyAccount();
      window.alert(t('Your account has been deleted.'));
    } catch {
      setLeaveFailed(true);
      setLeaving(false);
    }
  }

  if (stopped)
    return (
      <AuthScreen
        back={{ label: t('Sign out'), disabled: signingOut, onClick: () => void signOut() }}
        status={{ icon: 'block', error: true }}
        title={t('This account has been stopped')}
        description={email}
      >
        <div className="auth-actions">
          <a className="primary" href={`mailto:${adminEmail}`}>
            {t('Contact the admin')}
          </a>
          {/* A stopped account can still leave; everything it saved is deleted with it. */}
          <button
            className="secondary"
            type="button"
            disabled={leaving || signingOut}
            onClick={() => void leave()}
          >
            {t(leaving ? 'Deleting account…' : 'Leave the service')}
          </button>
          {leaveFailed && <p role="alert">{t('Could not delete the account. Try again.')}</p>}
        </div>
      </AuthScreen>
    );

  return (
    <AuthScreen
      back={{ label: t('Sign out'), disabled: signingOut, onClick: () => void signOut() }}
      title={t('Enter invite code')}
      description={email}
    >
      {checkFailed ? (
        <div className="auth-actions">
          <button className="primary" type="button" onClick={retryCheck}>
            {t('Try again')}
          </button>
          <p role="alert">{t(messages.check)}</p>
        </div>
      ) : (
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="invite-code">{t('Invite code')}</label>
            <input
              id="invite-code"
              value={code}
              placeholder=" "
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
          </div>
          <button className="primary" type="submit" disabled={!entered || pending}>
            {t(pending ? 'Checking…' : 'Join')}
          </button>
          {error && <p role="alert">{t(messages[error])}</p>}
        </form>
      )}
      <p className="auth-hint">{t('Leaving without a code deletes this account.')}</p>
    </AuthScreen>
  );
}
