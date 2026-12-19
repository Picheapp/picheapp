import test from 'node:test';
import assert from 'node:assert/strict';
import { quote, matches } from '../app/demo-anuncios/sponsored-placement.ts';

const campaign = { search: true, category: true, keyword: 'Mofóngo', categoryId: 'restaurantes', days: 7 };

test('quotes both slots and refuses no placement or bad duration', () => {
  assert.equal(quote(campaign), 70);
  assert.equal(quote({ ...campaign, category: false }), 35);
  assert.equal(quote({ ...campaign, search: false, category: false }), null);
  assert.equal(quote({ ...campaign, days: -1 }), null);
  assert.equal(quote({ ...campaign, days: 1.5 }), null);
  assert.equal(quote({ ...campaign, keyword: '  ' }), null);
});

test('only matching searches or categories get the relevant paid slot', () => {
  assert.equal(matches(campaign, 'search', 'mejor MOFONGO cerca'), true);
  assert.equal(matches(campaign, 'search', 'mofongoX'), false);
  assert.equal(matches(campaign, 'search', ''), false);
  assert.equal(matches(campaign, 'category', 'restaurantes'), true);
  assert.equal(matches(campaign, 'category', 'plomeria'), false);
  assert.equal(matches({ ...campaign, category: false }, 'category', 'restaurantes'), false);
  assert.equal(matches({ ...campaign, search: false }, 'search', 'mofongo'), false);
});
