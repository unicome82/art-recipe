import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freePlan, plans } from '../src/utils/plans.ts';
import { inviteCodePattern, isInviteResult, normalizeInviteCode } from '../src/utils/invite.ts';
import en from '../src/locales/en.ts';

const migration = (name: string) =>
  readFileSync(new URL(`../supabase/migrations/${name}`, import.meta.url), 'utf8');
const limits = migration('202612010003_raise_free_limits.sql');
const invites = migration('202612010004_invite_codes.sql');

test('server quota slots match the Free plan limits', () => {
  assert.match(
    limits,
    new RegExp(
      `images_quota_slot_check\\s+check \\(quota_slot between 1 and ${freePlan.images}\\)`,
    ),
  );
  assert.match(
    limits,
    new RegExp(
      `prompts_quota_slot_check\\s+check \\(quota_slot between 1 and ${freePlan.prompts}\\)`,
    ),
  );
  const slots = [...limits.matchAll(/generate_series\(1, (\d+)\)/g)].map(([, count]) =>
    Number(count),
  );
  assert.deepEqual(
    slots.sort((a, b) => a - b),
    [freePlan.prompts, freePlan.images].sort((a, b) => a - b),
  );
});

test('limit messages name the Free plan limits', () => {
  const messages = Object.keys(en).join('\n');
  assert.match(messages, new RegExp(`up to ${freePlan.prompts} prompts`));
  assert.match(messages, new RegExp(`${freePlan.images}-image limit`));
});

test('the plan list starts with Free and every plan has a unique id', () => {
  assert.equal(plans[0].id, 'free');
  assert.equal(plans[0].images, freePlan.images);
  assert.equal(new Set(plans.map((plan) => plan.id)).size, plans.length);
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
