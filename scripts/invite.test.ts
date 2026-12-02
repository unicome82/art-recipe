import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  defaultInviteUses,
  memberLimit,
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
const details = readFileSync(
  new URL('../supabase/migrations/202612020004_invite_details.sql', import.meta.url),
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
    stopped_at: null,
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

test('stopped codes report as stopped before any other status', () => {
  const invite = {
    code: 'ART-STOP',
    max_uses: 20,
    used_count: 20,
    expires_at: '2026-12-01T00:00:00Z',
    note: null,
    created_at: '2026-11-01T00:00:00Z',
    stopped_at: '2026-11-15T00:00:00Z',
  };
  assert.equal(inviteStatus(invite, Date.parse('2026-12-02T00:00:00Z')), 'stopped');
});

test('the server caps invited members, admins not counted, at the client limit', () => {
  assert.equal(defaultInviteUses, 1);
  assert.ok(memberLimit > defaultInviteUses);
  assert.ok(details.includes(`) >= ${memberLimit} then\n    return 'full';`));
  assert.match(
    details,
    /not exists \(select 1 from public\.studio_admins a where a\.user_id = m\.user_id\)/,
  );
  assert.ok(isInviteResult('full'));
  for (const name of ['list_invite_codes', 'list_studio_members', 'stop_invite_code']) {
    const start = details.indexOf(`function public.${name}(`);
    const body = details.slice(start, details.indexOf('$$;', start));
    assert.ok(start >= 0 && body.includes('perform public.require_studio_admin();'), name);
  }
});

test('only the admin can delete a stopped code that nobody joined with', () => {
  const sql = readFileSync(
    new URL('../supabase/migrations/202612020006_delete_invite_code.sql', import.meta.url),
    'utf8',
  );
  assert.ok(sql.includes('perform public.require_studio_admin();'));
  assert.ok(sql.includes('c.stopped_at is not null'));
  assert.match(
    sql,
    /not exists \(select 1 from public\.studio_members m where m\.invite_code = c\.code\)/,
  );
});

test('admin moderation is limited to admins and hidden images stay private', () => {
  const sql = readFileSync(
    new URL('../supabase/migrations/202612020007_admin_moderation.sql', import.meta.url),
    'utf8',
  );
  for (const name of [
    'admin_hide_image',
    'list_hidden_images',
    'admin_begin_image_removal',
    'admin_finish_image_removal',
    'set_member_suspended',
  ]) {
    const start = sql.indexOf(`function public.${name}(`);
    const body = sql.slice(start, sql.indexOf('$$;', start));
    assert.ok(start >= 0 && body.includes('perform public.require_studio_admin();'), name);
  }
  assert.ok(
    sql.includes(
      "visibility = case when hidden_at is null then image_visibility else 'private' end",
    ),
  );
  assert.ok(sql.includes("hidden_reason = 'suspended'"));
});

test('suspending an image owner goes through the admin-only suspension', () => {
  const sql = readFileSync(
    new URL('../supabase/migrations/202612020008_suspend_image_owner.sql', import.meta.url),
    'utf8',
  );
  assert.ok(sql.includes('perform public.require_studio_admin();'));
  assert.ok(sql.includes('perform public.set_member_suspended(owner_id, true);'));
});

test('members delete their own account only after their image files are gone', () => {
  const sql = readFileSync(
    new URL('../supabase/migrations/202612020009_delete_my_account.sql', import.meta.url),
    'utf8',
  );
  assert.ok(sql.includes('delete from auth.users where id = me;'));
  assert.ok(sql.includes("message = 'account_files_remaining'"));
  assert.equal((sql.match(/message = 'admin_cannot_leave'/g) ?? []).length, 2);
});

test('used codes whose members all left can be deleted, codes with members cannot', () => {
  const sql = readFileSync(
    new URL('../supabase/migrations/202612020010_delete_left_invite_code.sql', import.meta.url),
    'utf8',
  );
  assert.ok(sql.includes('perform public.require_studio_admin();'));
  assert.ok(sql.includes('(c.stopped_at is not null or c.used_count > 0)'));
  assert.match(
    sql,
    /not exists \(select 1 from public\.studio_members m where m\.invite_code = c\.code\)/,
  );
});

test('the public invite check answers for one code and requires every validity rule', () => {
  const sql = readFileSync(
    new URL('../supabase/migrations/202612020012_check_invite_code.sql', import.meta.url),
    'utf8',
  );
  for (const rule of [
    'c.stopped_at is null',
    'c.used_count < c.max_uses',
    '(c.expires_at is null or c.expires_at > now())',
  ])
    assert.ok(sql.includes(rule), rule);
  assert.ok(sql.includes('returns boolean'));
});
