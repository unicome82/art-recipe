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
export function takeInviteFromAddress() {
  const url = new URL(window.location.href);
  const code = normalizeInviteCode(url.searchParams.get('invite') ?? '');
  if (!url.searchParams.has('invite')) return;
  url.searchParams.delete('invite');
  window.history.replaceState(window.history.state, '', url);
  if (!inviteCodePattern.test(code)) return;
  try {
    localStorage.setItem(inviteKey, code);
  } catch {
    // The code can still be typed in after sign-in.
  }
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
