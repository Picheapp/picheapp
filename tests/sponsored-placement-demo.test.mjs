import test from 'node:test';
import assert from 'node:assert/strict';
import { quote, matches, makeSlots, canReserve } from '../app/demo-anuncios/sponsored-placement.ts';

const campaign = { search: true, category: true, keyword: 'Mofóngo', categoryId: 'restaurantes', blocks: 1 };

test('premium fixed-block prices and no purchase under 14 days', () => {
  assert.equal(quote(campaign), 219);
  assert.equal(quote({ ...campaign, search: false, blocks: 2 }), 198);
  assert.equal(quote({ ...campaign, category: false, blocks: 2 }), 298);
  assert.equal(quote({ ...campaign, blocks: 0 }), null);
  assert.equal(quote({ ...campaign, blocks: 1.5 }), null);
  assert.equal(quote({ ...campaign, blocks: 5 }), null);
  assert.equal(quote({ ...campaign, search: false, category: false }), null);
});

test('only permits contiguous available 14-day blocks for every chosen placement', () => {
  const slots = makeSlots('2026-12-18');
  assert.equal(slots[0].start, '2026-12-19');
  assert.equal(slots[0].end, '2027-01-01');
  assert.equal(slots[1].start, '2027-01-02');
  assert.equal(canReserve({ ...campaign, blocks: 4 }, slots, 0), true);
  assert.equal(canReserve({ ...campaign, blocks: 2 }, slots, 3), false);
  assert.equal(canReserve({ ...campaign, search: false, blocks: 2 }, slots, 3), true);
  assert.equal(canReserve(campaign, slots, -1), false);
  assert.equal(canReserve({ ...campaign, blocks: 2 }, slots, slots.length - 1), false);
});

test('sponsored result still requires matching search or category', () => {
  assert.equal(matches(campaign, 'search', 'mejor MOFONGO cerca'), true);
  assert.equal(matches(campaign, 'search', 'pizza'), false);
  assert.equal(matches(campaign, 'category', 'restaurantes'), true);
  assert.equal(matches(campaign, 'category', 'plomeria'), false);
});
