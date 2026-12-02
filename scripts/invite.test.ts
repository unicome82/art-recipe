import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  activeInviteCodes,
  defaultInviteUses,
  inviteSeats,
  isInviteResult,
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
const members = readFileSync(
  new URL('../supabase/migrations/202612020002_list_studio_members.sql', import.meta.url),
  'utf8',
);
const suspension = readFileSync(
  new URL('../supabase/migrations/202612020003_member_suspension.sql', import.meta.url),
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

test('active invite codes are the ones that still accept people, newest first', () => {
  const now = Date.parse('2026-12-02T00:00:00Z');
  const invite = (code: string, created: string, extra: Partial<InviteCode> = {}): InviteCode => ({
    code,
    max_uses: 20,
    used_count: 0,
    expires_at: '2027-01-01T00:00:00Z',
    note: null,
    created_at: created,
    ...extra,
  });
  const codes = [
    invite('ART-OLD', '2026-11-01T00:00:00Z'),
    invite('ART-FULL', '2026-12-01T00:00:00Z', { used_count: 20 }),
    invite('ART-NEW', '2026-11-20T00:00:00Z'),
  ];
  assert.deepEqual(
    activeInviteCodes(codes, now).map((invite) => invite.code),
    ['ART-NEW', 'ART-OLD'],
  );
  assert.deepEqual(activeInviteCodes([codes[1]], now), []);
});

test('the member list is limited to admin accounts', () => {
  assert.ok(members.includes('perform public.require_studio_admin();'));
  assert.match(
    members,
    /grant execute on function public\.list_studio_members\(\) to authenticated/,
  );
});

test('suspended accounts are blocked and only the admin can change them', () => {
  for (const name of ['list_studio_members', 'set_member_suspended']) {
    const start = suspension.indexOf(`create function public.${name}(`);
    const body = suspension.slice(start, suspension.indexOf('$$;', start));
    assert.ok(start >= 0 && body.includes('perform public.require_studio_admin();'), name);
  }
  assert.match(suspension, /admin_cannot_be_suspended/);
  assert.equal((suspension.match(/m\.suspended_at is null/g) ?? []).length, 3);
  assert.ok(isInviteResult('suspended'));
  assert.ok(suspension.includes("'suspended'"));
});

test('the admin counts as the first person on every code', () => {
  assert.deepEqual(inviteSeats({ used_count: 0, max_uses: defaultInviteUses - 1 }), {
    used: 1,
    total: defaultInviteUses,
  });
  assert.deepEqual(inviteSeats({ used_count: 2, max_uses: 19 }), { used: 3, total: 20 });
});
