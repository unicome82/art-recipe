import test from 'node:test';
import assert from 'node:assert/strict';
import { looksLikeEmail } from '../src/utils/email.ts';

test('Sign-in buttons turn on only for an email-shaped address', () => {
  for (const ok of ['a@b.co', ' member@example.com ', 'first.last@mail.example.kr'])
    assert.equal(looksLikeEmail(ok), true, ok);
  for (const bad of ['', 'a', 'a@', 'a@b', 'a@b.', '@b.co', 'a b@c.co', 'a@b..co'])
    assert.equal(looksLikeEmail(bad), false, bad);
});
