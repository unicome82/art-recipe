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

// An unused code shows no status; the rest say why the code no longer works.
const statusLabels: Record<Exclude<InviteStatus, 'active'>, string> = {
  stopped: 'Stopped',
  expired: 'Expired',
  'used-up': 'Used',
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
  // A code's validity reads as full dates, e.g. 2026년 12월 2일 ~ 2027년 1월 1일.
  const longDate = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'long' });
  const memberList = Array.isArray(members) ? members : [];
  const codeList = Array.isArray(codes) ? codes : [];
  const membersByCode = new Map<string, StudioMember[]>();
  for (const member of memberList)
    if (member.invite_code)
      membersByCode.set(member.invite_code, [
        ...(membersByCode.get(member.invite_code) ?? []),
        member,
      ]);
  // Admins joined without a code and are listed last; so are accounts from before invites.
  const withoutCode = memberList.filter(
    (member) => !codeList.some((invite) => invite.code === member.invite_code),
  );
  const admins = withoutCode.filter((member) => member.is_admin);
  const others = withoutCode.filter((member) => !member.is_admin);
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

  function toggle(key: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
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

  // Only a stopped code that nobody joined with can be removed; the server checks both.
  async function deleteCode(target: string) {
    if (!supabase || !window.confirm(t('Delete {{code}}?', { code: target }))) return;
    const { error } = await supabase.rpc('delete_invite_code', { target });
    if (error) setError('Could not delete the code.');
    void load();
  }

  // An unused code is removed outright: stopping it first closes the link even if the
  // delete fails, and the server only deletes stopped codes that nobody joined with.
  async function removeUnusedCode(target: string) {
    if (!supabase || !window.confirm(t('Delete {{code}}?', { code: target }))) return;
    const stopped = await supabase.rpc('stop_invite_code', { target });
    const removed = stopped.error ? stopped : await supabase.rpc('delete_invite_code', { target });
    if (removed.error) setError('Could not delete the code.');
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
    const open = expanded.has(member.user_id);
    const detailsId = `${id}-${member.user_id}`;
    return (
      <li
        key={member.user_id}
        className="invite-member"
        data-suspended={member.suspended_at ? '' : undefined}
      >
        <div className="invite-row">
          <span className="invite-email">{member.email}</span>
          {!member.is_admin && (
            <button
              className="secondary"
              type="button"
              onClick={() => void setSuspended(member, !member.suspended_at)}
            >
              {t(member.suspended_at ? 'Resume' : 'Stop')}
            </button>
          )}
          <button
            className="icon-button invite-toggle"
            type="button"
            aria-expanded={open}
            aria-controls={detailsId}
            aria-label={t(open ? 'Collapse' : 'Expand')}
            onClick={() => toggle(member.user_id)}
          >
            <Icon name={open ? 'expand_less' : 'expand_more'} size="20" />
          </button>
        </div>
        {open && (
          <dl id={detailsId} className="invite-details">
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
        )}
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
              const joined = membersByCode.get(invite.code) ?? [];
              // A code someone joined with counts as used, even an older multi-person one.
              const status = inviteStatus(invite);
              const state = status === 'active' && joined.length > 0 ? 'used-up' : status;
              return (
                <li key={invite.code} className="invite-code-item" data-status={state}>
                  <div className="invite-row">
                    <span className="invite-name">
                      <strong>{invite.code}</strong>
                      {state !== 'active' && (
                        <span className="invite-status">{t(statusLabels[state])}</span>
                      )}
                    </span>
                    {state === 'stopped' && joined.length === 0 && (
                      <span className="invite-actions">
                        <button
                          className="secondary"
                          type="button"
                          onClick={() => void deleteCode(invite.code)}
                        >
                          {t('Delete')}
                        </button>
                      </span>
                    )}
                    {state === 'active' && joined.length === 0 && (
                      <span className="invite-actions">
                        <button
                          className="secondary"
                          type="button"
                          onClick={() => void copy(invite.code)}
                        >
                          <Icon name="link" size="16" />
                          {t('Copy link')}
                        </button>
                        <button
                          className="secondary"
                          type="button"
                          onClick={() => void removeUnusedCode(invite.code)}
                        >
                          {t('Delete')}
                        </button>
                      </span>
                    )}
                  </div>
                  {state !== 'stopped' && (
                    <p className="invite-meta">
                      {t('Valid {{start}} – {{end}}', {
                        start: longDate.format(new Date(invite.created_at)),
                        end: invite.expires_at ? longDate.format(new Date(invite.expires_at)) : '—',
                      })}
                    </p>
                  )}
                  {joined.length > 0 && <ul className="invite-members">{joined.map(memberRow)}</ul>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {admins.length > 0 && (
        <section className="invite-codeless" aria-labelledby={`${id}-admins`}>
          <h3 id={`${id}-admins`}>{t('Admin')}</h3>
          <ul className="invite-members">{admins.map(memberRow)}</ul>
        </section>
      )}
      {others.length > 0 && (
        <section className="invite-codeless" aria-labelledby={`${id}-others`}>
          <h3 id={`${id}-others`}>{t('Joined without a code')}</h3>
          <ul className="invite-members">{others.map(memberRow)}</ul>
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
