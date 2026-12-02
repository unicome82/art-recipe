// Matches the invite_codes.code check in the invite migration.
export const inviteCodePattern = /^[A-Z0-9-]{4,32}$/;
export const inviteCodeMaxLength = 32;

const inviteKey = 'my-studio-invite-code';

export function normalizeInviteCode(value: string) {
  return value.trim().toUpperCase();
}

export type InviteResult = 'joined' | 'member' | 'invalid' | 'limited';

export function isInviteResult(value: unknown): value is InviteResult {
  return value === 'joined' || value === 'member' || value === 'invalid' || value === 'limited';
}

// An invite link (?invite=CODE) is kept across the sign-in redirect, which may open a new tab.
// Returns whether this visit came from a valid invite link.
export function takeInviteFromAddress() {
  const url = new URL(window.location.href);
  const code = normalizeInviteCode(url.searchParams.get('invite') ?? '');
  if (!url.searchParams.has('invite')) return false;
  url.searchParams.delete('invite');
  window.history.replaceState(window.history.state, '', url);
  if (!inviteCodePattern.test(code)) return false;
  try {
    localStorage.setItem(inviteKey, code);
  } catch {
    // The code can still be typed in after sign-in.
  }
  return true;
}

export function savedInviteCode() {
  try {
    return localStorage.getItem(inviteKey) ?? '';
  } catch {
    return '';
  }
}

export function clearSavedInviteCode() {
  try {
    localStorage.removeItem(inviteKey);
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}

// Letters and digits that are hard to misread when a code is typed by hand.
const codeAlphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateInviteCode(
  random = (count: number) => crypto.getRandomValues(new Uint8Array(count)),
) {
  const bytes = random(6);
  return `ART-${Array.from(bytes, (byte) => codeAlphabet[byte % codeAlphabet.length]).join('')}`;
}

export const defaultInviteUses = 20;
export const defaultInviteDays = 30;
export const maxInviteUses = 1000;
export const maxInviteNoteLength = 100;

export interface InviteCode {
  code: string;
  max_uses: number;
  used_count: number;
  expires_at: string | null;
  note: string | null;
  created_at: string;
}

export interface StudioMember {
  email: string;
  joined_at: string;
  invite_code: string | null;
}

export type InviteStatus = 'active' | 'expired' | 'used-up';

export function inviteStatus(invite: InviteCode, now = Date.now()): InviteStatus {
  if (invite.expires_at && Date.parse(invite.expires_at) <= now) return 'expired';
  if (invite.used_count >= invite.max_uses) return 'used-up';
  return 'active';
}

// The admin shares one code at a time: the newest one that still accepts people.
export function currentInviteCode(codes: InviteCode[], now = Date.now()) {
  return [...codes]
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .find((invite) => inviteStatus(invite, now) === 'active');
}

export function inviteLink(code: string, origin = window.location.origin) {
  return `${origin}/?invite=${encodeURIComponent(code)}`;
}

// Date inputs use the viewer's local calendar day; a code stays valid through that whole day.
export function localDateInput(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function endOfLocalDay(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, 23, 59, 59, 999);
}
