import { forwardRef, useId, useImperativeHandle, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from './Icon';
import { supabase } from '../utils/supabase';
import {
  defaultInviteDays,
  defaultInviteUses,
  endOfLocalDay,
  generateInviteCode,
  inviteCodeMaxLength,
  inviteCodePattern,
  inviteLink,
  inviteStatus,
  localDateInput,
  maxInviteNoteLength,
  maxInviteUses,
  normalizeInviteCode,
  type InviteCode,
} from '../utils/invite';

const statusLabels = { active: 'Active', expired: 'Expired', 'used-up': 'Used up' } as const;

function defaultExpiry() {
  const date = new Date();
  date.setDate(date.getDate() + defaultInviteDays);
  return localDateInput(date);
}

export interface InviteCodesHandle {
  open: () => void;
}

// Shown only to admin accounts; the server checks admin access again on every call.
// Rendered beside the account dialog, not inside it, so account styles do not apply here.
const InviteCodes = forwardRef<InviteCodesHandle>(function InviteCodes(_, ref) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [codes, setCodes] = useState<InviteCode[] | 'loading' | 'error'>('loading');
  const [code, setCode] = useState(generateInviteCode);
  const [uses, setUses] = useState(String(defaultInviteUses));
  const [expiry, setExpiry] = useState(defaultExpiry);
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const dateFormat = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium' });
  const today = localDateInput(new Date());

  async function load() {
    if (!supabase) return;
    setCodes('loading');
    const { data, error } = await supabase.rpc('list_invite_codes');
    setCodes(error || !Array.isArray(data) ? 'error' : (data as InviteCode[]));
  }

  function open() {
    setStatus('');
    setError('');
    dialog.current?.showModal();
    void load();
  }
  useImperativeHandle(ref, () => ({ open }));

  async function copy(value: string) {
    const link = inviteLink(value);
    try {
      await navigator.clipboard.writeText(link);
      setStatus(t('Invite link copied: {{link}}', { link }));
    } catch {
      setStatus(t('Invite link: {{link}}', { link }));
    }
  }

  async function issue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || pending) return;
    const entered = normalizeInviteCode(code);
    const count = Number(uses);
    if (
      !inviteCodePattern.test(entered) ||
      !Number.isInteger(count) ||
      count < 1 ||
      count > maxInviteUses ||
      !expiry ||
      expiry < today
    ) {
      setError('Check the code, number of people, and expiry date.');
      return;
    }
    setPending(true);
    setError('');
    setStatus('');
    const { error } = await supabase.rpc('create_invite_code', {
      new_code: entered,
      uses: count,
      expires: endOfLocalDay(expiry).toISOString(),
      memo: note.trim(),
    });
    setPending(false);
    if (error) {
      setError(
        error.code === 'PT409' ? 'This invite code already exists.' : 'Could not issue the code.',
      );
      return;
    }
    setCode(generateInviteCode());
    setNote('');
    await copy(entered);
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
        <label>
          <span>{t('Code')}</span>
          <span className="invite-code-field">
            <input
              value={code}
              maxLength={inviteCodeMaxLength}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              required
              onChange={(event) => setCode(event.currentTarget.value)}
            />
            <button
              className="icon-button"
              type="button"
              aria-label={t('New random code')}
              onClick={() => setCode(generateInviteCode())}
            >
              <Icon name="refresh" size="20" />
            </button>
          </span>
        </label>
        <label>
          <span>{t('People')}</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={maxInviteUses}
            required
            value={uses}
            onChange={(event) => setUses(event.currentTarget.value)}
          />
        </label>
        <label>
          <span>{t('Expires')}</span>
          <input
            type="date"
            min={today}
            required
            value={expiry}
            onChange={(event) => setExpiry(event.currentTarget.value)}
          />
        </label>
        <label>
          <span>{t('Note')}</span>
          <input
            value={note}
            maxLength={maxInviteNoteLength}
            onChange={(event) => setNote(event.currentTarget.value)}
          />
        </label>
        <button className="primary" type="submit" disabled={pending}>
          {t(pending ? 'Issuing…' : 'Issue and copy link')}
        </button>
      </form>
      {status && (
        <p className="invite-status" role="status">
          {status}
        </p>
      )}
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
                <li key={invite.code} data-status={state}>
                  <div className="invite-code">
                    <strong>{invite.code}</strong>
                    {invite.note && <span>{invite.note}</span>}
                  </div>
                  <span className="invite-usage">
                    {invite.used_count} / {invite.max_uses}
                  </span>
                  <span className="invite-expiry">
                    {invite.expires_at ? dateFormat.format(new Date(invite.expires_at)) : '—'}
                  </span>
                  <span className="selected-option fixed-option">{t(statusLabels[state])}</span>
                  <span className="invite-actions">
                    <button
                      className="icon-button"
                      type="button"
                      aria-label={t('Copy invite link for {{code}}', { code: invite.code })}
                      onClick={() => void copy(invite.code)}
                    >
                      <Icon name="link" size="20" />
                    </button>
                    {state === 'active' && (
                      <button
                        className="icon-button"
                        type="button"
                        aria-label={t('Stop {{code}}', { code: invite.code })}
                        onClick={() => void stop(invite.code)}
                      >
                        <Icon name="block" size="20" />
                      </button>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </dialog>
  );
});

export default InviteCodes;
