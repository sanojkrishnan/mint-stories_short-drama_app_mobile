import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renewalDelay } from '../src/player/renewalDelay.ts';

const grant = { playbackId: 'fixture', expiresAt: new Date(300000).toISOString() };

// A long interruption must not skip renewal after the first attempt.
test('renew once per grant and immediately after a long pause', () => {
  assert.equal(renewalDelay(grant, 0, 1000), 289000);
  assert.equal(renewalDelay(grant, 0, 310000), 0);
  assert.equal(renewalDelay({ ...grant, vipUntil: grant.expiresAt }, 0, 1000), undefined);
  assert.equal(renewalDelay({ ...grant, playbackId: undefined }, 0, 1000), undefined);
  assert.equal(renewalDelay(grant, 299999, 300000), undefined);
  assert.equal(renewalDelay({ ...grant, expiresAt: 'invalid' }, 0, 1000), undefined);
});
