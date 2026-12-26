import test from 'node:test';
import assert from 'node:assert/strict';
import { puertoRicoPeriods } from '../lib/admin/stats-periods.ts';
test('Monday before 04:00 UTC is still Sunday and in the prior week in Puerto Rico', () => {
  assert.deepEqual(puertoRicoPeriods(new Date('2026-12-21T03:59:59Z')), {
    today:'2026-12-20T04:00:00.000Z',
    week:'2026-12-14T04:00:00.000Z',
  });
});
test('Puerto Rico midnight starts Monday for both ranges', () => {
  assert.deepEqual(puertoRicoPeriods(new Date('2026-12-21T04:00:00Z')), {
    today:'2026-12-21T04:00:00.000Z',
    week:'2026-12-21T04:00:00.000Z',
  });
});
test('week begins on Monday across a year boundary', () => {
  assert.equal(puertoRicoPeriods(new Date('2027-01-02T13:00:00Z')).week,'2026-12-28T04:00:00.000Z');
});
