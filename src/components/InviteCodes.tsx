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
  inviteSeats,
  inviteStatus,
  localDateInput,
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
// Several invite codes can be shared at once; people who open a link and sign in become members.
const InviteCodes = forwardRef<InviteCodesHandle>(function InviteCodes(_, ref) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [codes, setCodes] = useState<Loaded<InviteCode>>('loading');
  const [members, setMembers] = useState<Loaded<StudioMember>>('loading');
  const [code, setCode] = useState(generateInviteCode);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ message: string; version: number } | null>(null);
  const dateFormat = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium' });
  const expiry = defaultExpiry();
  // Accounts that joined with each code, shown on that code's row.
  const accountsByCode = new Map<string, string[]>();
  const admins = Array.isArray(members)
    ? members.filter((member) => member.is_admin).map((member) => member.email)
    : [];
  if (Array.isArray(members))
    for (const member of members)
      if (member.invite_code)
        accountsByCode.set(member.invite_code, [
          ...(accountsByCode.get(member.invite_code) ?? []),
          member.email,
        ]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function load() {
    if (!supabase) return;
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
    setCodes('loading');
    setMembers('loading');
    setCode(generateInviteCode());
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
      uses: defaultInviteUses - 1,
      expires: expiry.toISOString(),
      memo: '',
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
    await copy(code);
    void load();
  }

  async function stopCode(target: string) {
    if (
      !supabase ||
      !window.confirm(t('Stop {{code}}? People who joined keep access.', { code: target }))
    )
      return;
    const { error } = await supabase.rpc('stop_invite_code', { target });
    if (error) setError('Could not stop the code.');
    void load();
  }

  async function setSuspended(member: StudioMember, suspend: boolean) {
    if (
      !supabase ||
      (suspend &&
        !window.confirm(
          t('Stop {{email}}? This account can no longer save prompts or upload images.', {
            email: member.email,
          }),
        ))
    )
      return;
    const { error } = await supabase.rpc('set_member_suspended', {
      target: member.user_id,
      suspend,
    });
    if (error) setError('Could not change the account.');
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
      <form className="invite-issue" onSubmit={(event) => void issue(event)}>
        <div className="invite-next">
          <strong>{code}</strong>
          <button
            className="icon-button"
            type="button"
            aria-label={t('New random code')}
            onClick={() => setCode(generateInviteCode())}
          >
            <Icon name="refresh" size="20" />
          </button>
        </div>
        <p className="invite-meta">
          {t('Expires {{date}}', { date: dateFormat.format(expiry) })} ·{' '}
          {t('Up to {{count}} people', { count: defaultInviteUses })}
        </p>
        <button className="primary" type="submit" disabled={pending}>
          {t(pending ? 'Issuing…' : 'Issue invite code')}
        </button>
        {error && <p role="alert">{t(error)}</p>}
      </form>
      <section className="invite-codes" aria-labelledby={`${id}-codes`}>
        <h3 id={`${id}-codes`}>
          {t('Issued codes')}
          {Array.isArray(codes) && <span className="invite-count">{codes.length}</span>}
        </h3>
        {codes === 'loading' ? (
          <p role="status">{t('Loading…')}</p>
        ) : codes === 'error' ? (
          <p role="alert">{t('Could not load invite codes.')}</p>
        ) : codes.length === 0 ? (
          <p>{t('No invite codes yet.')}</p>
        ) : (
          <ul>
            {codes.map((invite) => {
              const state = inviteStatus(invite);
              const accounts = [...admins, ...(accountsByCode.get(invite.code) ?? [])];
              const seats = inviteSeats(invite);
              return (
                <li key={invite.code} data-status={state}>
                  <div className="invite-row">
                    <strong>{invite.code}</strong>
                    <span className="invite-meta">
                      {state === 'expired'
                        ? t('Expired')
                        : state === 'used-up'
                          ? t('Full')
                          : invite.expires_at
                            ? t('Expires {{date}}', {
                                date: dateFormat.format(new Date(invite.expires_at)),
                              })
                            : t('No expiry')}
                    </span>
                    <span className="invite-usage">
                      {seats.used} / {seats.total}
                    </span>
                    {state === 'active' && (
                      <span className="invite-actions">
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
                          onClick={() => void stopCode(invite.code)}
                        >
                          {t('Stop')}
                        </button>
                      </span>
                    )}
                  </div>
                  <p className="invite-accounts">
                    {accounts.length ? accounts.join(', ') : t('No accounts yet')}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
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
              <li
                key={member.user_id}
                className="invite-row"
                data-suspended={member.suspended_at ? '' : undefined}
              >
                <span className="invite-email">{member.email}</span>
                <span className="invite-meta">
                  {member.suspended_at
                    ? t('Stopped')
                    : dateFormat.format(new Date(member.joined_at))}
                </span>
                {member.is_admin ? (
                  <span className="invite-admin">{t('Admin')}</span>
                ) : (
                  <button
                    className="secondary"
                    type="button"
                    onClick={() => void setSuspended(member, !member.suspended_at)}
                  >
                    {t(member.suspended_at ? 'Resume' : 'Stop')}
                  </button>
                )}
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
