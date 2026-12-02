import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from './Icon';
import PlanDialog from './PlanDialog';
import InviteCodes, { type InviteCodesHandle } from './InviteCodes';
import { supabase } from '../utils/supabase';
import { freePlan } from '../utils/plans';
import { minPasswordLength } from '../utils/password';
import { deleteMyAccount } from '../utils/account';
import {
  filenamePrefix,
  maxFilenamePrefixLength,
  minFilenamePrefixLength,
} from '../utils/imageName';

type Usage = number | 'loading' | 'error';
interface Props {
  email: string;
  uploadPrefix: string;
  automaticPrefix: string;
  avatarUrl?: string;
  emailLogin: boolean;
  imageUsage: Usage;
  promptUsage: Usage;
  retryUsage: () => void;
}

function AccountAvatar({ url }: { url?: string }) {
  const [failed, setFailed] = useState(false);
  return url && !failed ? (
    <img
      className="account-photo"
      src={url}
      alt=""
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  ) : (
    <Icon name="person" size="20" />
  );
}

export default function AccountMenu({
  email,
  uploadPrefix,
  automaticPrefix,
  avatarUrl,
  emailLogin,
  imageUsage,
  promptUsage,
  retryUsage,
}: Props) {
  const { t, i18n } = useTranslation();
  const format = new Intl.NumberFormat(i18n.resolvedLanguage);
  const dialog = useRef<HTMLDialogElement>(null);
  const planDialog = useRef<HTMLDialogElement>(null);
  const inviteCodes = useRef<InviteCodesHandle>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  // Only admin accounts see invite code management; the server enforces it as well.
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let active = true;
    void client.rpc('is_studio_admin').then(({ data }) => {
      if (active) setAdmin(data === true);
    });
    return () => {
      active = false;
    };
  }, []);

  const prefixId = useId();
  const [prefixInput, setPrefixInput] = useState(uploadPrefix);
  const [savingPrefix, setSavingPrefix] = useState(false);
  const [prefixStatus, setPrefixStatus] = useState<'saved' | 'invalid' | 'error' | null>(null);

  // A password lets the account sign in with its email without waiting for a link.
  const passwordId = useId();
  const [password, setPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<
    'saved' | 'short' | 'same' | 'weak' | 'reauth' | 'error' | null
  >(null);
  const passwordMessages = {
    saved: 'Password changed.',
    short: 'Use at least {{min}} characters.',
    same: 'This is already your password.',
    weak: 'Choose a stronger password.',
    reauth: 'For security, sign out and sign in again, then set the password.',
    error: 'Could not save the password.',
  } as const;

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || savingPassword) return;
    if (password.length < minPasswordLength) {
      setPasswordStatus('short');
      return;
    }
    setSavingPassword(true);
    setPasswordStatus(null);
    const { error } = await supabase.auth.updateUser({ password });
    setSavingPassword(false);
    if (!error) {
      setPassword('');
      setPasswordStatus('saved');
    } else if (error.code === 'same_password') setPasswordStatus('same');
    else if (error.code === 'weak_password') setPasswordStatus('weak');
    else if (error.code === 'reauthentication_needed') setPasswordStatus('reauth');
    else setPasswordStatus('error');
  }

  async function savePrefix(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || savingPrefix) return;
    const entered = prefixInput.trim();
    const prefix = filenamePrefix(entered);
    if (entered && !prefix) {
      setPrefixStatus('invalid');
      return;
    }
    setSavingPrefix(true);
    setPrefixStatus(null);
    try {
      const { error } = await supabase.auth.updateUser({ data: { filename_prefix: prefix } });
      if (error) throw error;
      setPrefixInput(prefix);
      setPrefixStatus('saved');
    } catch {
      setPrefixStatus('error');
    } finally {
      setSavingPrefix(false);
    }
  }

  // Leaving is confirmed by typing the account email; admins keep their account.
  const [leaving, setLeaving] = useState(false);
  const [leaveEmail, setLeaveEmail] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [leaveFailed, setLeaveFailed] = useState(false);

  async function leave() {
    if (deletingAccount || leaveEmail.trim().toLowerCase() !== email.toLowerCase()) return;
    setDeletingAccount(true);
    setLeaveFailed(false);
    try {
      await deleteMyAccount();
      window.alert(t('Your account has been deleted.'));
    } catch {
      setLeaveFailed(true);
      setDeletingAccount(false);
    }
  }

  async function signOut() {
    if (!supabase || pending) return;
    setPending(true);
    setFailed(false);
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
    } catch {
      setFailed(true);
      setPending(false);
    }
  }

  return (
    <>
      <button
        className="icon-button account-trigger"
        aria-label={t('Account')}
        aria-haspopup="dialog"
        onClick={() => {
          setPrefixInput(uploadPrefix);
          setPrefixStatus(null);
          dialog.current?.showModal();
        }}
      >
        <AccountAvatar key={avatarUrl} url={avatarUrl} />
      </button>
      <dialog ref={dialog} className="save-style-dialog account-dialog" aria-label={t('Account')}>
        <header className="panel-heading">
          {email && (
            <div className="account-identity">
              <span className="account-avatar">
                <AccountAvatar key={avatarUrl} url={avatarUrl} />
              </span>
              <p>{email}</p>
            </div>
          )}
          <button
            className="icon-button close-button"
            aria-label={t('Close')}
            onClick={() => dialog.current?.close()}
          >
            <Icon name="close" size="24" className="w200" />
          </button>
        </header>
        <form className="account-filename" onSubmit={(event) => void savePrefix(event)}>
          <label htmlFor={prefixId}>{t('Filename prefix')}</label>
          <div>
            <input
              id={prefixId}
              value={prefixInput}
              placeholder={automaticPrefix}
              maxLength={maxFilenamePrefixLength}
              aria-describedby={`${prefixId}-help`}
              aria-invalid={prefixStatus === 'invalid'}
              autoComplete="off"
              spellCheck={false}
              disabled={savingPrefix}
              onChange={(event) => {
                setPrefixInput(event.currentTarget.value);
                setPrefixStatus(null);
              }}
            />
            <button
              className="secondary"
              type="submit"
              disabled={savingPrefix || prefixInput.trim() === uploadPrefix}
            >
              {t(savingPrefix ? 'Saving…' : 'Save')}
            </button>
          </div>
          <p id={`${prefixId}-help`}>
            {t('Set a filename prefix ({{min}}–{{max}} English characters).', {
              min: minFilenamePrefixLength,
              max: maxFilenamePrefixLength,
            })}
            <br />
            {t('Leave blank to use the automatic prefix.')}
          </p>
          {prefixStatus === 'saved' && <p role="status">{t('Filename prefix saved.')}</p>}
          {prefixStatus === 'invalid' && (
            <p role="alert">
              {t(
                'Use {{min}}–{{max}} English letters, numbers, hyphens, or underscores. Start with a letter or number.',
                { min: minFilenamePrefixLength, max: maxFilenamePrefixLength },
              )}
            </p>
          )}
          {prefixStatus === 'error' && (
            <p role="alert">{t('Could not save the filename prefix.')}</p>
          )}
        </form>
        {emailLogin && (
          <form className="account-filename" onSubmit={(event) => void savePassword(event)}>
            <label htmlFor={passwordId}>{t('Change password')}</label>
            <div>
              <input
                id={passwordId}
                type="password"
                autoComplete="new-password"
                value={password}
                placeholder={t('New password ({{min}}+ characters)', { min: minPasswordLength })}
                aria-describedby={`${passwordId}-help`}
                aria-invalid={passwordStatus === 'short' || passwordStatus === 'weak'}
                disabled={savingPassword}
                onChange={(event) => {
                  setPassword(event.currentTarget.value);
                  setPasswordStatus(null);
                }}
              />
              <button className="secondary" type="submit" disabled={savingPassword || !password}>
                {t(savingPassword ? 'Saving…' : 'Save')}
              </button>
            </div>
            <p id={`${passwordId}-help`}>{t('Change the password you use to sign in.')}</p>
            {passwordStatus && (
              <p role={passwordStatus === 'saved' ? 'status' : 'alert'}>
                {t(passwordMessages[passwordStatus], { min: minPasswordLength })}
              </p>
            )}
          </form>
        )}
        <section className="account-usage" aria-labelledby={`${prefixId}-usage`}>
          <header className="account-usage-heading">
            <h3 id={`${prefixId}-usage`}>
              <span className="selected-option fixed-option">Free</span>
              {t('Usage')}
            </h3>
            <button
              className="primary"
              type="button"
              aria-haspopup="dialog"
              onClick={() => planDialog.current?.showModal()}
            >
              {t('Change plan')}
            </button>
          </header>
          {(
            [
              ['Image storage', imageUsage, freePlan.storageBytes, 'bytes'],
              ['Saved prompts', promptUsage, freePlan.prompts, 'count'],
            ] as const
          ).map(([label, count, limit, unit]) => (
            <div className="account-usage-row" key={label}>
              <div>
                <span>{t(label)}</span>
                {typeof count === 'number' && (
                  <span className="account-count">
                    {unit === 'bytes'
                      ? t('{{percent}}% in use', {
                          percent: Math.min(100, Math.round((count / limit) * 100)),
                        })
                      : `${format.format(count)} / ${format.format(limit)}`}
                  </span>
                )}
              </div>
              {typeof count === 'number' ? (
                <>
                  <progress aria-label={t(label)} value={count} max={limit} />
                  {count >= limit && <p>{t('Limit reached')}</p>}
                </>
              ) : (
                <p role="status">
                  {t(count === 'loading' ? 'Loading usage…' : 'Usage unavailable')}
                </p>
              )}
            </div>
          ))}
          {(imageUsage === 'error' || promptUsage === 'error') && (
            <button type="button" className="secondary" onClick={retryUsage}>
              {t('Try again')}
            </button>
          )}
        </section>
        {failed && <p role="alert">{t('Could not sign out. Try again.')}</p>}
        <div className="save-style-actions">
          {admin && (
            <button
              className="secondary"
              type="button"
              aria-haspopup="dialog"
              onClick={() => inviteCodes.current?.open()}
            >
              {t('Manage invites')}
            </button>
          )}
          <button className="secondary" disabled={pending} onClick={() => void signOut()}>
            {t(pending ? 'Signing out…' : 'Sign out')}
          </button>
        </div>
        {!admin &&
          (leaving ? (
            <section className="account-leave" aria-labelledby={`${prefixId}-leave`}>
              <h3 id={`${prefixId}-leave`}>{t('Delete account')}</h3>
              <p>
                {t(
                  'Your saved images and prompts will be deleted for good and cannot be restored. To come back, you will need a new invite.',
                )}
              </p>
              <label htmlFor={`${prefixId}-leave-email`}>{t('Type your email to confirm')}</label>
              <input
                id={`${prefixId}-leave-email`}
                type="email"
                autoComplete="off"
                value={leaveEmail}
                placeholder={email}
                disabled={deletingAccount}
                onChange={(event) => setLeaveEmail(event.currentTarget.value)}
              />
              {leaveFailed && <p role="alert">{t('Could not delete the account. Try again.')}</p>}
              <div>
                <button
                  className="secondary"
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => {
                    setLeaving(false);
                    setLeaveEmail('');
                    setLeaveFailed(false);
                  }}
                >
                  {t('Cancel')}
                </button>
                <button
                  className="primary"
                  type="button"
                  disabled={
                    deletingAccount || leaveEmail.trim().toLowerCase() !== email.toLowerCase()
                  }
                  onClick={() => void leave()}
                >
                  {t(deletingAccount ? 'Deleting account…' : 'Delete account')}
                </button>
              </div>
            </section>
          ) : (
            <button className="account-leave-link" type="button" onClick={() => setLeaving(true)}>
              {t('Delete account')}
            </button>
          ))}
      </dialog>
      <PlanDialog ref={planDialog} current="free" />
      {admin && <InviteCodes ref={inviteCodes} />}
    </>
  );
}
