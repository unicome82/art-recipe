import {
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import Icon from './Icon';
import { supabase } from '../utils/supabase';
import {
  defaultInviteDays,
  defaultInviteUses,
  endOfLocalDay,
  generateInviteCode,
  inviteLink,
  inviteStatus,
  localDateInput,
  maxInviteNoteLength,
  type InviteCode,
} from '../utils/invite';

export interface InviteCodesHandle {
  open: () => void;
}

function defaultExpiry() {
  const date = new Date();
  date.setDate(date.getDate() + defaultInviteDays);
  return endOfLocalDay(localDateInput(date));
}

// Shown only to admin accounts; the server checks admin access again on every call.
// Rendered beside the account dialog, not inside it, so account styles do not apply here.
// Each code gets a generated name, the default number of people and expiry; only the note is typed.
const InviteCodes = forwardRef<InviteCodesHandle>(function InviteCodes(_, ref) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [codes, setCodes] = useState<InviteCode[] | 'loading' | 'error'>('loading');
  const [code, setCode] = useState(generateInviteCode);
  const [expiry, setExpiry] = useState(defaultExpiry);
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ message: string; version: number } | null>(null);
  const dateFormat = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium' });

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function load() {
    if (!supabase) return;
    setCodes('loading');
    const { data, error } = await supabase.rpc('list_invite_codes');
    setCodes(error || !Array.isArray(data) ? 'error' : (data as InviteCode[]));
  }

  function open() {
    setError('');
    setToast(null);
    setCode(generateInviteCode());
    setExpiry(defaultExpiry());
    dialog.current?.showModal();
    void load();
  }
  useImperativeHandle(ref, () => ({ open }));

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(inviteLink(value));
      setToast({ message: 'Invite link copied.', version: Date.now() });
    } catch {
      setError('Could not copy the invite link.');
    }
  }

  async function issue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || pending) return;
    setPending(true);
    setError('');
    const { error } = await supabase.rpc('create_invite_code', {
      new_code: code,
      uses: defaultInviteUses,
      expires: expiry.toISOString(),
      memo: note.trim(),
    });
    setPending(false);
    if (error) {
      // A generated name can collide with an existing code; the next attempt gets a new one.
      setCode(generateInviteCode());
      setError(
        error.code === 'PT409' ? 'This invite code already exists.' : 'Could not issue the code.',
      );
      return;
    }
    setCode(generateInviteCode());
    setExpiry(defaultExpiry());
    setNote('');
    await copy(code);
    void load();
  }

  async function stop(target: string) {
    if (
      !supabase ||
      !window.confirm(t('Stop {{code}}? People who joined keep access.', { code: target }))
    )
      return;
    const { error } = await supabase.rpc('stop_invite_code', { target });
    if (error) setError('Could not stop the code.');
    void load();
  }

  return (
    <dialog
      ref={dialog}
      className="save-style-dialog invite-dialog"
      aria-labelledby={`${id}-title`}
    >
      <header className="panel-heading">
        <h2 id={`${id}-title`}>{t('Invite codes')}</h2>
        <button
          className="icon-button close-button"
          aria-label={t('Close')}
          onClick={() => dialog.current?.close()}
        >
          <Icon name="close" size="24" className="w200" />
        </button>
      </header>
      <form className="invite-form" onSubmit={(event) => void issue(event)}>
        <p className="invite-row">
          <strong>{code}</strong>
          <span className="invite-expiry">
            {t('Expires {{date}}', { date: dateFormat.format(expiry) })}
          </span>
          <span className="invite-usage">
            {t('Up to {{count}} people', { count: defaultInviteUses })}
          </span>
        </p>
        <div className="invite-note-field">
          <input
            value={note}
            maxLength={maxInviteNoteLength}
            placeholder={t('Note (optional)')}
            aria-label={t('Note')}
            onChange={(event) => setNote(event.currentTarget.value)}
          />
          <button className="primary" type="submit" disabled={pending}>
            {t(pending ? 'Issuing…' : 'Issue')}
          </button>
        </div>
      </form>
      {error && <p role="alert">{t(error)}</p>}
      <section className="invite-list" aria-labelledby={`${id}-list`}>
        <h3 id={`${id}-list`}>{t('Issued codes')}</h3>
        {codes === 'loading' ? (
          <p role="status">{t('Loading…')}</p>
        ) : codes === 'error' ? (
          <p role="alert">
            {t('Could not load invite codes.')}{' '}
            <button className="secondary" type="button" onClick={() => void load()}>
              {t('Try again')}
            </button>
          </p>
        ) : codes.length === 0 ? (
          <p>{t('No invite codes yet.')}</p>
        ) : (
          <ul>
            {codes.map((invite) => {
              const state = inviteStatus(invite);
              return (
                <li key={invite.code} className="invite-row" data-status={state}>
                  <div className="invite-code">
                    <span>
                      <strong>{invite.code}</strong>
                      <span className="invite-expiry">
                        {state === 'expired'
                          ? t('Expired')
                          : invite.expires_at
                            ? t('Expires {{date}}', {
                                date: dateFormat.format(new Date(invite.expires_at)),
                              })
                            : t('No expiry')}
                      </span>
                    </span>
                    {invite.note && <span className="invite-note">{invite.note}</span>}
                  </div>
                  <span className="invite-actions">
                    {state === 'active' && (
                      <>
                        <button
                          className="secondary"
                          type="button"
                          onClick={() => void copy(invite.code)}
                        >
                          {t('Copy link')}
                        </button>
                        <button
                          className="secondary"
                          type="button"
                          onClick={() => void stop(invite.code)}
                        >
                          {t('Stop')}
                        </button>
                      </>
                    )}
                  </span>
                  <span className="invite-usage">
                    {invite.used_count} / {invite.max_uses}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {toast && (
        <div key={toast.version} className="toast" role="status">
          <Icon name="check" size="16" />
          <span className="toast-message">{t(toast.message)}</span>
        </div>
      )}
    </dialog>
  );
});

export default InviteCodes;
