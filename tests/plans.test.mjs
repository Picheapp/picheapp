import assert from 'node:assert/strict';
import test from 'node:test';
import { activePlan } from '../lib/plans.ts';
const now = Date.parse('2026-12-18T12:00:00Z');
test('a paid plan counts only until plan_until', () => {
  assert.equal(activePlan('pro', '2026-12-20T00:00:00Z', now), 'pro');
  assert.equal(activePlan('premium', '2026-12-20T00:00:00Z', now), 'premium');
  assert.equal(activePlan('pro', '2026-12-01T00:00:00Z', now), 'free');
  assert.equal(activePlan('pro', null, now), 'free');
  assert.equal(activePlan('free', '2027-01-01T00:00:00Z', now), 'free');
  assert.equal(activePlan('gold', '2027-01-01T00:00:00Z', now), 'free');
});
