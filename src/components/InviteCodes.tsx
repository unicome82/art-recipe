import { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from './Icon';
import { supabase } from '../utils/supabase';
import { formatBytes } from '../utils/plans';
import {
  defaultInviteDays,
  defaultInviteUses,
  endOfLocalDay,
  generateInviteCode,
  inviteLink,
  inviteStatus,
  localDateInput,
  memberLimit,
  type InviteCode,
  type InviteStatus,
  type StudioMember,
} from '../utils/invite';

export interface InviteCodesHandle {
  open: () => void;
}

type Loaded<T> = T[] | 'loading' | 'error';

const statusLabels: Record<InviteStatus, string> = {
  active: 'Active',
  stopped: 'Stopped',
  expired: 'Expired',
  'used-up': 'Full',
};

function defaultExpiry() {
  const date = new Date();
  date.setDate(date.getDate() + defaultInviteDays);
  return endOfLocalDay(localDateInput(date));
}

// Shown only to admin accounts; the server checks admin access again on every call.
// Rendered beside the account dialog, not inside it, so account styles do not apply here.
// Issued codes stack in a list; each lists the members who joined with it, collapsed by default.
const InviteCodes = forwardRef<InviteCodesHandle>(function InviteCodes(_, ref) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [codes, setCodes] = useState<Loaded<InviteCode>>('loading');
  const [members, setMembers] = useState<Loaded<StudioMember>>('loading');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ message: string; version: number } | null>(null);
  const dateFormat = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium' });
  const format = (value: string | null) => (value ? dateFormat.format(new Date(value)) : '—');
  const memberList = Array.isArray(members) ? members : [];
  const codeList = Array.isArray(codes) ? codes : [];
  const membersByCode = new Map<string, StudioMember[]>();
  for (const member of memberList)
    if (member.invite_code)
      membersByCode.set(member.invite_code, [
        ...(membersByCode.get(member.invite_code) ?? []),
        member,
      ]);
  // The admin and accounts from before invites are listed last, without a code.
  const withoutCode = memberList.filter(
    (member) => !codeList.some((invite) => invite.code === member.invite_code),
  );
  const invited = memberList.filter((member) => !member.is_admin).length;
  const full = invited >= memberLimit;

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function load() {
    if (!supabase) return;
    const [codeRows, memberRows] = await Promise.all([
      supabase.rpc('list_invite_codes'),
      supabase.rpc('list_studio_members'),
    ]);
    setCodes(
      codeRows.error || !Array.isArray(codeRows.data) ? 'error' : (codeRows.data as InviteCode[]),
    );
    setMembers(
      memberRows.error || !Array.isArray(memberRows.data)
        ? 'error'
        : (memberRows.data as StudioMember[]),
    );
  }

  function open() {
    setError('');
    setToast(null);
    setCodes('loading');
    setMembers('loading');
    setExpanded(new Set());
    dialog.current?.showModal();
    void load();
  }
  useImperativeHandle(ref, () => ({ open }));

  function toggle(code: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(code)) next.add(code);
      return next;
    });
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(inviteLink(value));
      setToast({ message: 'Invite link copied.', version: Date.now() });
    } catch {
      setError('Could not copy the invite link.');
    }
  }

  async function create(code: string) {
    return supabase!.rpc('create_invite_code', {
      new_code: code,
      uses: defaultInviteUses,
      expires: defaultExpiry().toISOString(),
      memo: '',
    });
  }

  async function issue() {
    if (!supabase || pending) return;
    setPending(true);
    setError('');
    // A generated name rarely collides with an existing code; try a fresh one once.
    let code = generateInviteCode();
    let result = await create(code);
    if (result.error?.code === 'PT409') {
      code = generateInviteCode();
      result = await create(code);
    }
    setPending(false);
    if (result.error) {
      setError('Could not issue the code.');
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

  function memberRow(member: StudioMember) {
    return (
      <li
        key={member.user_id}
        className="invite-member"
        data-suspended={member.suspended_at ? '' : undefined}
      >
        <div className="invite-row">
          <span className="invite-email">{member.email}</span>
          {member.is_admin ? (
            <span className="invite-meta">{t('Admin')}</span>
          ) : (
            <button
              className="secondary"
              type="button"
              onClick={() => void setSuspended(member, !member.suspended_at)}
            >
              {t(member.suspended_at ? 'Resume' : 'Stop')}
            </button>
          )}
        </div>
        <dl className="invite-details">
          <div>
            <dt>{t('Joined')}</dt>
            <dd>{format(member.joined_at)}</dd>
          </div>
          <div>
            <dt>{t('Last sign-in')}</dt>
            <dd>{format(member.last_sign_in_at)}</dd>
          </div>
          <div>
            <dt>{t('Saved images')}</dt>
            <dd>
              {member.image_count} · {formatBytes(member.image_bytes, i18n.resolvedLanguage)}
            </dd>
          </div>
          <div>
            <dt>{t('Saved prompts')}</dt>
            <dd>{member.prompt_count}</dd>
          </div>
          {member.suspended_at && (
            <div>
              <dt>{t('Stopped')}</dt>
              <dd>{format(member.suspended_at)}</dd>
            </div>
          )}
        </dl>
      </li>
    );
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
      <div className="invite-issue">
        <button
          className="primary"
          type="button"
          disabled={pending || full || !Array.isArray(members)}
          onClick={() => void issue()}
        >
          {t(pending ? 'Issuing…' : 'Issue invite code')}
        </button>
        <p className="invite-meta">
          {full
            ? t('All member spots are taken.')
            : t('Invited members {{count}} / {{limit}} · codes are valid for {{days}} days', {
                count: invited,
                limit: memberLimit,
                days: defaultInviteDays,
              })}
        </p>
        {error && <p role="alert">{t(error)}</p>}
      </div>
      <section className="invite-codes" aria-labelledby={`${id}-codes`}>
        <h3 id={`${id}-codes`}>
          {t('Issued codes')}
          {Array.isArray(codes) && <span className="invite-count">{codes.length}</span>}
        </h3>
        {codes === 'loading' || members === 'loading' ? (
          <p role="status">{t('Loading…')}</p>
        ) : codes === 'error' || members === 'error' ? (
          <p role="alert">
            {t('Could not load invite codes.')}{' '}
            <button className="secondary" type="button" onClick={() => void load()}>
              {t('Try again')}
            </button>
          </p>
        ) : codes.length === 0 ? (
          <p className="invite-meta">{t('No invite codes yet.')}</p>
        ) : (
          <ul>
            {codes.map((invite) => {
              const state = inviteStatus(invite);
              const joined = membersByCode.get(invite.code) ?? [];
              const open = expanded.has(invite.code);
              const listId = `${id}-${invite.code}`;
              return (
                <li key={invite.code} className="invite-code-item" data-status={state}>
                  <div className="invite-row">
                    <button
                      className="icon-button invite-toggle"
                      type="button"
                      aria-expanded={open}
                      aria-controls={listId}
                      aria-label={t(open ? 'Collapse' : 'Expand')}
                      disabled={joined.length === 0}
                      onClick={() => toggle(invite.code)}
                    >
                      <Icon name={open ? 'expand_less' : 'expand_more'} size="20" />
                    </button>
                    <strong>{invite.code}</strong>
                    <span className="invite-status">{t(statusLabels[state])}</span>
                    <span className="invite-joined">
                      {t('{{count}} joined', { count: joined.length })}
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
                  <p className="invite-meta invite-dates">
                    {t('Issued {{date}}', { date: format(invite.created_at) })} ·{' '}
                    {state === 'stopped'
                      ? t('Stopped {{date}}', { date: format(invite.stopped_at) })
                      : t('Expires {{date}}', { date: format(invite.expires_at) })}
                  </p>
                  {open && joined.length > 0 && (
                    <ul id={listId} className="invite-members">
                      {joined.map(memberRow)}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {withoutCode.length > 0 && (
        <section className="invite-codeless" aria-labelledby={`${id}-codeless`}>
          <h3 id={`${id}-codeless`}>{t('Joined without a code')}</h3>
          <ul className="invite-members">{withoutCode.map(memberRow)}</ul>
        </section>
      )}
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
