import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyFreePlan, formatBytes, freePlan, plans } from '../src/utils/plans.ts';
import { inviteCodePattern, isInviteResult, normalizeInviteCode } from '../src/utils/invite.ts';
import en from '../src/locales/en.ts';

const migration = (name: string) =>
  readFileSync(new URL(`../supabase/migrations/${name}`, import.meta.url), 'utf8');
const limits = migration('202612060002_configurable_free_plan.sql');
const invites = migration('202612010004_invite_codes.sql');
test('server reads both Free limits from the configurable row', () => {
  assert.match(limits, /select prompt_limit into strict max_prompts from public.free_plan_limits/);
  assert.match(limits, /count\(\*\).*>= max_prompts/);
  assert.match(limits, /generate_series\(1, max_prompts\)/);
  assert.match(
    limits,
    /select storage_bytes into strict max_storage_bytes from public.free_plan_limits/,
  );
  assert.match(limits, /grant update \(prompt_limit, storage_bytes\).*to artrecipe_quota_writer/);
});

test('quota messages use values supplied at runtime', () => {
  const messages = Object.keys(en).join('\n');
  assert.ok(messages.includes('up to {{limit}} prompts'));
  assert.ok(messages.includes('its {{limit}} of image storage'));
});

test('the plan list starts with Free and every plan has a unique id', () => {
  assert.equal(plans[0].id, 'free');
  assert.equal(plans[0].storage, freePlan.storageBytes);
  assert.equal(new Set(plans.map((plan) => plan.id)).size, plans.length);
});

test('Free plan displays the same limits fetched from Supabase', () => {
  const original = { prompt_limit: freePlan.prompts, storage_bytes: freePlan.storageBytes };
  try {
    applyFreePlan({ prompt_limit: 48, storage_bytes: 32 * 1024 * 1024 });
    assert.equal(freePlan.prompts, 48);
    assert.equal(plans[0].prompts, 48);
    assert.equal(plans[0].storage, 32 * 1024 * 1024);
    applyFreePlan({ prompt_limit: -1, storage_bytes: 0 });
    assert.equal(plans[0].prompts, 48);
  } finally {
    applyFreePlan(original);
  }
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
