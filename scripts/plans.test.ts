import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { formatBytes, freePlan, plans } from '../src/utils/plans.ts';
import { inviteCodePattern, isInviteResult, normalizeInviteCode } from '../src/utils/invite.ts';
import en from '../src/locales/en.ts';

const migration = (name: string) =>
  readFileSync(new URL(`../supabase/migrations/${name}`, import.meta.url), 'utf8');
const limits = migration('202612060001_raise_prompt_limit.sql');
const invites = migration('202612010004_invite_codes.sql');
const storage = migration('202612020005_image_storage_quota.sql');

test('server limits match the Free plan', () => {
  assert.match(
    limits,
    new RegExp(
      `prompts_quota_slot_check\\s+check \\(quota_slot between 1 and ${freePlan.prompts}\\)`,
    ),
  );
  assert.ok(limits.includes(`generate_series(1, ${freePlan.prompts})`));
  // Images are limited by storage (full image plus thumbnail), not by count.
  assert.ok(storage.includes(`), 0) + new.bytes > ${freePlan.storageBytes} then`));
  assert.ok(storage.includes('new.quota_slot := null;'));
});

test('limit messages name the Free plan limits', () => {
  const messages = Object.keys(en).join('\n');
  assert.match(messages, new RegExp(`up to ${freePlan.prompts} prompts`));
  assert.ok(messages.includes(`its ${formatBytes(freePlan.storageBytes)} of image storage`));
});

test('the plan list starts with Free and every plan has a unique id', () => {
  assert.equal(plans[0].id, 'free');
  assert.equal(plans[0].storage, freePlan.storageBytes);
  assert.equal(new Set(plans.map((plan) => plan.id)).size, plans.length);
});

test('storage sizes read as MB or GB', () => {
  assert.equal(formatBytes(40 * 1024 * 1024, 'en'), '40 MB');
  assert.equal(formatBytes(12.34 * 1024 * 1024, 'en'), '12 MB');
  assert.equal(formatBytes(1.5 * 1024 * 1024, 'en'), '1.5 MB');
  assert.equal(formatBytes(2 * 1024 * 1024 * 1024, 'en'), '2 GB');
  assert.equal(formatBytes(0, 'en'), '0 MB');
});

test('invite codes use the same format on the client and the server', () => {
  assert.ok(invites.includes(`check (code ~ '${inviteCodePattern.source}')`));
  assert.equal(normalizeInviteCode('  art-2026 '), 'ART-2026');
  assert.ok(inviteCodePattern.test('ART-2026'));
  assert.ok(!inviteCodePattern.test('ART'));
  assert.ok(!inviteCodePattern.test('ART 2026'));
});

test('invite redemption results are limited to the server statuses', () => {
  for (const status of ['joined', 'member', 'invalid', 'limited']) {
    assert.ok(isInviteResult(status));
    assert.ok(invites.includes(`'${status}'`), status);
  }
  assert.ok(!isInviteResult('error'));
});
