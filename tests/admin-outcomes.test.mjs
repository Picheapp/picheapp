import test from 'node:test';
import assert from 'node:assert/strict';
import { cohortRetention, adPlacementTotals } from '../lib/admin-outcomes.ts';

test('cohorts mature before entering denominator and repeat on a different PR day', () => {
 const rows = [
  {visitor:'a',created_at:'2026-10-01T04:00:00Z'},
  {visitor:'a',created_at:'2026-10-01T12:00:00Z'},
  {visitor:'a',created_at:'2026-10-08T22:00:00Z'},
  {visitor:'b',created_at:'2026-10-01T16:00:00Z'},
  {visitor:'b',created_at:'2026-10-31T22:00:00Z'},
  {visitor:'c',created_at:'2026-10-31T14:00:00Z'},
  {visitor:null,created_at:'2026-10-01T14:00:00Z'},
 ];
 assert.deepEqual(cohortRetention(rows,'2026-11-01'),{d7:{eligible:2,returned:1},d30:{eligible:2,returned:2}});
});

test('ad results are period-free counters by approved placement key and do not return PII', () => {
 assert.deepEqual(adPlacementTotals([{placement:'home',views:10,clicks:1},{placement:'home',views:30,clicks:3},{placement:'search',views:0,clicks:3}]),[
  {placement:'home',views:40,clicks:4,rate:10},{placement:'search',views:0,clicks:3,rate:null}
 ]);
});
