import test from 'node:test';
import assert from 'node:assert/strict';
import { acceptsPublicBookings } from '../lib/public-booking.ts';

test('acepta reservas únicamente para una ficha publicada con reservas activadas', () => {
  assert.equal(acceptsPublicBookings({ status:'approved',bookable:true }), true);
  assert.equal(acceptsPublicBookings({ status:'approved',bookable:false }), false);
  assert.equal(acceptsPublicBookings({ status:'approved',bookable:null }), false);
  assert.equal(acceptsPublicBookings({ status:'pending',bookable:true }), false);
  assert.equal(acceptsPublicBookings({ status:'rejected',bookable:true }), false);
});
