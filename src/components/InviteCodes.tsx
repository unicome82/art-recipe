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
  currentInviteCode,
  defaultInviteDays,
  defaultInviteUses,
  endOfLocalDay,
  generateInviteCode,
  inviteLink,
  localDateInput,
  maxInviteNoteLength,
  type InviteCode,
  type StudioMember,
} from '../utils/invite';

export interface InviteCodesHandle {
  open: () => void;
}

type Loaded<T> = T[] | 'loading' | 'error';

function defaultExpiry() {
  const date = new Date();
  date.setDate(date.getDate() + defaultInviteDays);
  return endOfLocalDay(localDateInput(date));
}

// Shown only to admin accounts; the server checks admin access again on every call.
// Rendered beside the account dialog, not inside it, so account styles do not apply here.
// One invite code is in use at a time; people who open its link and sign in become members.
const InviteCodes = forwardRef<InviteCodesHandle>(function InviteCodes(_, ref) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [codes, setCodes] = useState<Loaded<InviteCode>>('loading');
  const [members, setMembers] = useState<Loaded<StudioMember>>('loading');
  const [code, setCode] = useState(generateInviteCode);
  const [expiry, setExpiry] = useState(defaultExpiry);
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ message: string; version: number } | null>(null);
  const dateFormat = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium' });
  const current = Array.isArray(codes) ? currentInviteCode(codes) : undefined;

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function load() {
    if (!supabase) return;
    setCodes('loading');
    setMembers('loading');
    const [codeList, memberList] = await Promise.all([
      supabase.rpc('list_invite_codes'),
      supabase.rpc('list_studio_members'),
    ]);
    setCodes(
      codeList.error || !Array.isArray(codeList.data) ? 'error' : (codeList.data as InviteCode[]),
    );
    setMembers(
      memberList.error || !Array.isArray(memberList.data)
        ? 'error'
        : (memberList.data as StudioMember[]),
    );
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
    // A generated name can collide with an existing code; the next attempt gets a new one.
    setCode(generateInviteCode());
    if (error) {
      setError(
        error.code === 'PT409' ? 'This invite code already exists.' : 'Could not issue the code.',
      );
      return;
    }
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
        <h2 id={`${id}-title`}>{t('Invite')}</h2>
        <button
          className="icon-button close-button"
          aria-label={t('Close')}
          onClick={() => dialog.current?.close()}
        >
          <Icon name="close" size="24" className="w200" />
        </button>
      </header>
      <section className="invite-current" aria-labelledby={`${id}-code`}>
        <h3 id={`${id}-code`}>{t('Invite code')}</h3>
        {codes === 'loading' ? (
          <p role="status">{t('Loading…')}</p>
        ) : codes === 'error' ? (
          <p role="alert">{t('Could not load invite codes.')}</p>
        ) : current ? (
          <>
            <p className="invite-row">
              <strong>{current.code}</strong>
              <span className="invite-expiry">
                {current.expires_at
                  ? t('Expires {{date}}', { date: dateFormat.format(new Date(current.expires_at)) })
                  : t('No expiry')}
              </span>
              <span className="invite-usage">
                {current.used_count} / {current.max_uses}
              </span>
            </p>
            {current.note && <p className="invite-note">{current.note}</p>}
            <div className="invite-actions">
              <button className="primary" type="button" onClick={() => void copy(current.code)}>
                {t('Copy invite link')}
              </button>
              <button className="secondary" type="button" onClick={() => void stop(current.code)}>
                {t('Stop')}
              </button>
            </div>
          </>
        ) : (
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
        )}
        {error && <p role="alert">{t(error)}</p>}
      </section>
      <section className="invite-members" aria-labelledby={`${id}-members`}>
        <h3 id={`${id}-members`}>
          {t('Members')}
          {Array.isArray(members) && <span className="invite-count">{members.length}</span>}
        </h3>
        {members === 'loading' ? (
          <p role="status">{t('Loading…')}</p>
        ) : members === 'error' ? (
          <p role="alert">
            {t('Could not load members.')}{' '}
            <button className="secondary" type="button" onClick={() => void load()}>
              {t('Try again')}
            </button>
          </p>
        ) : members.length === 0 ? (
          <p>{t('No members yet.')}</p>
        ) : (
          <ul>
            {members.map((member) => (
              <li key={`${member.email}-${member.joined_at}`} className="invite-row">
                <span className="invite-email">{member.email}</span>
                <span className="invite-joined">
                  {dateFormat.format(new Date(member.joined_at))}
                </span>
              </li>
            ))}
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
