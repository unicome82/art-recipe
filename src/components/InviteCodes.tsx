import { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from './Icon';
import Toast from './Toast';
import { supabase } from '../utils/supabase';
import { adminHideImage, adminRemoveImage } from '../utils/imageGallery';
import { freePlan } from '../utils/plans';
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

interface HiddenImage {
  id: string;
  file_name: string;
  email: string;
  hidden_at: string;
  hidden_reason: 'admin' | 'suspended';
}

// An unused code that still works needs no tag.
const statusLabels: Record<Exclude<InviteStatus, 'active'>, string> = {
  stopped: 'Stopped',
  expired: 'Expired',
  'used-up': 'Used',
};
const megabyte = 1024 * 1024;

// The code an account joined with, shown small inside the account's details.
interface JoinedCode {
  code: string;
  state: InviteStatus;
}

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
  const [hiddenImages, setHiddenImages] = useState<HiddenImage[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ message: string; version: number } | null>(null);
  const megabytes = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 1 });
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
  // Stopped codes nobody joined with are hidden; the daily cleanup deletes them.
  const visibleCodes = codeList.filter(
    (invite) => !invite.stopped_at || (membersByCode.get(invite.code)?.length ?? 0) > 0,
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
    const [codeRows, memberRows, hiddenRows] = await Promise.all([
      supabase.rpc('list_invite_codes'),
      supabase.rpc('list_studio_members'),
      supabase.rpc('list_hidden_images'),
    ]);
    setHiddenImages(Array.isArray(hiddenRows.data) ? (hiddenRows.data as HiddenImage[]) : []);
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

  async function showImage(image: HiddenImage) {
    try {
      await adminHideImage(image.id, false);
    } catch {
      setError('Could not show the image again.');
    }
    void load();
  }

  async function deleteImage(image: HiddenImage) {
    if (
      !window.confirm(
        t('Delete {{name}} for good? This cannot be undone.', { name: image.file_name }),
      )
    )
      return;
    try {
      await adminRemoveImage(image.id);
    } catch {
      setError('Could not delete the image. Try again.');
    }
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

  function memberRow(member: StudioMember, joinedCode?: JoinedCode) {
    const open = expanded.has(member.user_id);
    const detailsId = `${id}-${member.user_id}`;
    const percent = Math.min(100, Math.round((member.image_bytes / freePlan.storageBytes) * 100));
    return (
      <li
        key={member.user_id}
        className="invite-member"
        data-suspended={member.suspended_at ? '' : undefined}
      >
        {/* The account takes the code's place; its code, tags and storage share the line,
            wrapping as needed, and the toggle stays at the right end. */}
        <div className="invite-row invite-member-row">
          <div className="invite-member-main">
            <Icon name="person" size="20" className="fill invite-avatar" />
            {/* Stopped is the account's state, not the code's: a plain tag before it. */}
            {member.suspended_at && <span className="invite-account-tag">{t('Stopped')}</span>}
            <strong className="invite-email">{member.email}</strong>
            <span className="invite-usage">{t('{{percent}}% in use', { percent })}</span>
          </div>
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
          <div id={detailsId} className="invite-details">
            <dl>
              <div>
                <dt>{t('Joined')}</dt>
                <dd>{format(member.joined_at)}</dd>
              </div>
              <div>
                <dt>{t('Last sign-in')}</dt>
                <dd>{format(member.last_sign_in_at)}</dd>
              </div>
              <div>
                <dt>{t('Image storage')}</dt>
                <dd>
                  {megabytes.format(member.image_bytes / megabyte)}/
                  {megabytes.format(freePlan.storageBytes / megabyte)}MB
                </dd>
              </div>
              <div>
                <dt>{t('Saved prompts')}</dt>
                <dd>
                  {member.prompt_count}/{freePlan.prompts}
                </dd>
              </div>
            </dl>
            {/* Last line: the code it joined with and its state, with Stop on the right. */}
            {(joinedCode || !member.is_admin) && (
              <div className="invite-code-line">
                {joinedCode && (
                  <span className="invite-code-meta">
                    {joinedCode.code}
                    {joinedCode.state !== 'active' && (
                      <span className="status-tag" data-status={joinedCode.state}>
                        {t(statusLabels[joinedCode.state])}
                      </span>
                    )}
                  </span>
                )}
                {!member.is_admin && (
                  <button
                    className="secondary"
                    type="button"
                    onClick={() => void setSuspended(member, !member.suspended_at)}
                  >
                    {t(member.suspended_at ? 'Resume' : 'Stop')}
                  </button>
                )}
              </div>
            )}
          </div>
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
          {Array.isArray(codes) && <span className="invite-count">{visibleCodes.length}</span>}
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
        ) : visibleCodes.length === 0 ? (
          <p className="invite-meta">{t('No invite codes yet.')}</p>
        ) : (
          <ul>
            {[...visibleCodes]
              // Codes still to hand out come first; used ones (joined or left) go last.
              .sort(
                (a, b) =>
                  Number((membersByCode.get(a.code)?.length ?? 0) > 0 || a.used_count > 0) -
                  Number((membersByCode.get(b.code)?.length ?? 0) > 0 || b.used_count > 0),
              )
              .map((invite) => {
                const joined = membersByCode.get(invite.code) ?? [];
                // A code someone joined with counts as used, even an older multi-person one.
                const status = inviteStatus(invite);
                const state = status === 'active' && joined.length > 0 ? 'used-up' : status;
                // Members who deleted their account leave the code used with nobody linked.
                const left = Math.max(0, invite.used_count - joined.length);
                const validity = t('Valid {{start}} – {{end}}', {
                  start: longDate.format(new Date(invite.created_at)),
                  end: invite.expires_at ? longDate.format(new Date(invite.expires_at)) : '—',
                });
                // A used code is shown as the account that joined with it.
                if (joined.length > 0)
                  return (
                    <li key={invite.code} className="invite-code-item" data-status={state}>
                      <ul className="invite-members">
                        {joined.map((member) => memberRow(member, { code: invite.code, state }))}
                      </ul>
                    </li>
                  );
                // A member who left also takes the code's place, with the code small below.
                if (left > 0)
                  return (
                    <li key={invite.code} className="invite-code-item" data-status={state}>
                      <div className="invite-row">
                        <strong className="invite-email">
                          {t(left === 1 ? 'A member who left' : '{{count}} members who left', {
                            count: left,
                          })}
                        </strong>
                        <span className="invite-code-meta">
                          {invite.code}
                          {state !== 'active' && (
                            <span className="status-tag" data-status={state}>
                              {t(statusLabels[state])}
                            </span>
                          )}
                        </span>
                        <span className="invite-actions">
                          <button
                            className="secondary"
                            type="button"
                            onClick={() => void deleteCode(invite.code)}
                          >
                            {t('Delete')}
                          </button>
                        </span>
                      </div>
                    </li>
                  );
                return (
                  <li key={invite.code} className="invite-code-item" data-status={state}>
                    <div className="invite-row">
                      <span className="invite-name">
                        <strong>{invite.code}</strong>
                        {state !== 'active' && (
                          <span className="status-tag" data-status={state}>
                            {t(statusLabels[state])}
                          </span>
                        )}
                      </span>
                      {state === 'stopped' && (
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
                      {/* An expired code nobody used can go; it is stopped first, then deleted. */}
                      {state === 'expired' && (
                        <span className="invite-actions">
                          <button
                            className="secondary"
                            type="button"
                            onClick={() => void removeUnusedCode(invite.code)}
                          >
                            {t('Delete')}
                          </button>
                        </span>
                      )}
                      {state === 'active' && (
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
                    {/* Validity matters only while the code can still be used or has run out. */}
                    {(state === 'active' || state === 'expired') && (
                      <p className="invite-meta">{validity}</p>
                    )}
                  </li>
                );
              })}
          </ul>
        )}
      </section>
      {hiddenImages.length > 0 && (
        <section className="invite-hidden" aria-labelledby={`${id}-hidden`}>
          <h3 id={`${id}-hidden`}>
            {t('Hidden images')}
            <span className="invite-count">{hiddenImages.length}</span>
          </h3>
          <ul className="invite-members">
            {hiddenImages.map((image) => (
              <li key={image.id} className="invite-member">
                <div className="invite-row">
                  <span className="invite-email">{image.file_name}</span>
                  {image.hidden_reason === 'admin' && (
                    <button
                      className="secondary"
                      type="button"
                      onClick={() => void showImage(image)}
                    >
                      {t('Show again')}
                    </button>
                  )}
                  <button
                    className="secondary"
                    type="button"
                    onClick={() => void deleteImage(image)}
                  >
                    {t('Delete')}
                  </button>
                </div>
                <p className="invite-meta">
                  {image.email} · {format(image.hidden_at)} ·{' '}
                  {t(image.hidden_reason === 'admin' ? 'Hidden by admin' : 'Hidden while stopped')}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {admins.length > 0 && (
        <section className="invite-codeless" aria-labelledby={`${id}-admins`}>
          <h3 id={`${id}-admins`}>{t('Admin')}</h3>
          <ul className="invite-members">{admins.map((member) => memberRow(member))}</ul>
        </section>
      )}
      {others.length > 0 && (
        <section className="invite-codeless" aria-labelledby={`${id}-others`}>
          <h3 id={`${id}-others`}>{t('Joined without a code')}</h3>
          <ul className="invite-members">{others.map((member) => memberRow(member))}</ul>
        </section>
      )}
      {toast && <Toast key={toast.version} message={t(toast.message)} />}
    </dialog>
  );
});

export default InviteCodes;
