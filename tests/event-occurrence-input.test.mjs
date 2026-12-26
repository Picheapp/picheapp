import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseOccurrenceInput } from '../lib/event-occurrence-input.ts';

const id = 'b7a1b793-f19a-4b1a-a476-2ee7b34ac8c7';
const f = (data) => { const form = new FormData(); for (const [k,v] of Object.entries(data)) form.set(k,v); return form; };
test('cancellation requires explicit confirmation', () => {
  assert.equal(parseOccurrenceInput(f({ id, action: 'cancel' })), null);
  assert.deepEqual(parseOccurrenceInput(f({ id, action: 'cancel', confirm: 'yes' })), { id, cancel: true, ticketType: null, price: null, capacity: null });
});
test('plain event price and capacity have explicit formats', () => {
  assert.deepEqual(parseOccurrenceInput(f({ id, action: 'edit', price: '30.55', capacity: '100' })), { id, cancel: false, ticketType: null, price: 30.55, capacity: 100 });
  assert.deepEqual(parseOccurrenceInput(f({ id, action: 'edit', price: '0', capacity: '' })), { id, cancel: false, ticketType: null, price: 0, capacity: null });
  for (const bad of ['', '-5', 'NaN', '1e3', '12.999', '99999999.99']) assert.equal(parseOccurrenceInput(f({ id, action: 'edit', price: bad, capacity: '' })), null);
  for (const bad of ['-1', '0', '2.6', '99999999999']) assert.equal(parseOccurrenceInput(f({ id, action: 'edit', price: '0', capacity: bad })), null);
});
test('global capacity-only change and a ticket type edit are distinct operations', () => {
  assert.deepEqual(parseOccurrenceInput(f({ id, action: 'capacity', capacity: '10' })), { id, cancel: false, ticketType: null, price: null, capacity: 10 });
  assert.equal(parseOccurrenceInput(f({ id, action: 'capacity', ticket_type: id, capacity: '10' })), null);
  assert.equal(parseOccurrenceInput(f({ id, action: 'edit', ticket_type: 'unknown', price: '0', capacity: '10' })), null);
});
