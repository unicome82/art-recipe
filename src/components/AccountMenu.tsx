import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from './Icon';
import { supabase } from '../utils/supabase';
import { freePlan } from '../utils/freePlan';

type Usage = number | 'loading' | 'error';
interface Props {
  email: string;
  imageUsage: Usage;
  promptUsage: Usage;
  retryUsage: () => void;
}

export default function AccountMenu({ email, imageUsage, promptUsage, retryUsage }: Props) {
  const { t, i18n } = useTranslation();
  const format = new Intl.NumberFormat(i18n.resolvedLanguage);
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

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
        className="icon-button"
        aria-label={t('Account')}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <Icon name="person" size="20" />
      </button>
      <dialog ref={dialog} className="save-style-dialog account-dialog" aria-label={t('Account')}>
        <header className="panel-heading">
          <h2>{t('Account')}</h2>
          <button
            className="icon-button close-button"
            aria-label={t('Close')}
            onClick={() => dialog.current?.close()}
          >
            <Icon name="close" size="20" />
          </button>
        </header>
        {email && (
          <div className="account-identity">
            <span className="account-avatar">
              <Icon name="person" size="20" />
            </span>
            <p>{email}</p>
          </div>
        )}
        <section className="account-usage" aria-label={t('Free plan usage')}>
          <h3>{t('Free plan usage')}</h3>
          {(
            [
              ['Saved images', imageUsage, freePlan.images],
              ['Saved prompts', promptUsage, freePlan.prompts],
            ] as const
          ).map(([label, count, limit]) => (
            <div className="account-usage-row" key={label}>
              <div>
                <span>{t(label)}</span>
                {typeof count === 'number' && (
                  <span className="account-count">
                    {format.format(count)} / {format.format(limit)}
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
          <button className="secondary" disabled={pending} onClick={() => void signOut()}>
            {t(pending ? 'Signing out…' : 'Sign out')}
          </button>
        </div>
      </dialog>
    </>
  );
}
