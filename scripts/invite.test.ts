import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  endOfLocalDay,
  generateInviteCode,
  inviteCodePattern,
  inviteLink,
  inviteStatus,
  localDateInput,
  maxInviteNoteLength,
  maxInviteUses,
  type InviteCode,
} from '../src/utils/invite.ts';

const admin = readFileSync(
  new URL('../supabase/migrations/202612020001_invite_admin.sql', import.meta.url),
  'utf8',
);

test('generated invite codes are valid and avoid look-alike characters', () => {
  const code = generateInviteCode(() => new Uint8Array([0, 1, 30, 31, 62, 255]));
  assert.match(code, inviteCodePattern);
  assert.match(code, /^ART-[A-HJKMNP-Z2-9]{6}$/);
  for (let i = 0; i < 50; i += 1) assert.match(generateInviteCode(), /^ART-[A-HJKMNP-Z2-9]{6}$/);
});

test('invite status reports expired, used-up and active codes', () => {
  const base: InviteCode = {
    code: 'ART-TEST',
    max_uses: 2,
    used_count: 0,
    expires_at: '2026-12-31T00:00:00Z',
    note: null,
    created_at: '2026-12-01T00:00:00Z',
  };
  const now = Date.parse('2026-12-02T00:00:00Z');
  assert.equal(inviteStatus(base, now), 'active');
  assert.equal(inviteStatus({ ...base, used_count: 2 }, now), 'used-up');
  assert.equal(inviteStatus({ ...base, expires_at: '2026-12-01T00:00:00Z' }, now), 'expired');
  assert.equal(
    inviteStatus({ ...base, used_count: 2, expires_at: '2026-12-01T00:00:00Z' }, now),
    'expired',
  );
});

test('the expiry date covers the whole chosen local day', () => {
  const end = endOfLocalDay('2026-12-31');
  assert.equal(localDateInput(end), '2026-12-31');
  assert.equal(end.getHours(), 23);
  assert.equal(end.getMinutes(), 59);
});

test('invite links carry the code in the invite parameter', () => {
  assert.equal(
    inviteLink('ART-2026', 'https://artrecipe.pages.dev'),
    'https://artrecipe.pages.dev/?invite=ART-2026',
  );
});

test('admin invite functions check admin access and share the client limits', () => {
  for (const name of ['list_invite_codes', 'create_invite_code', 'stop_invite_code']) {
    const start = admin.indexOf(`create function public.${name}(`);
    const body = admin.slice(start, admin.indexOf('$$;', start));
    assert.ok(start >= 0 && body.includes('perform public.require_studio_admin();'), name);
  }
  assert.ok(admin.includes(`entered !~ '${inviteCodePattern.source}'`));
  assert.ok(admin.includes(`uses not between 1 and ${maxInviteUses}`));
  assert.ok(admin.includes(`char_length(coalesce(memo, '')) > ${maxInviteNoteLength}`));
  assert.doesNotMatch(admin, /grant execute on function[^;]*require_studio_admin/);
});
