import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogQuery, catalogMatches, selectSearchKind, zipCatalogSuggestions } from './catalog-query.ts';

test('rejects punctuation as input, caps length, and preserves accents', () => {
  assert.equal(catalogQuery(',,, ☀'), '');
  assert.equal(catalogQuery("Café (Ponce) '").trim(), 'Café Ponce');
  assert.equal(catalogQuery('a'.repeat(90)).length, 60);
});

test('matches complete terms across title and locality without accents', () => {
  assert.equal(catalogMatches('Café San Juan', 'Cafe Don José', 'San Juan'), true);
  assert.equal(catalogMatches('San Juan Café', 'Cafe Don José', 'Ponce'), false);
});

test('rejects non-existent search tabs and keeps approved keys', () => {
  assert.equal(selectSearchKind('private'), 'all');
  assert.equal(selectSearchKind('offer'), 'offer');
});

test('balances suggestions across sections and returns only their public fields', () => {
  const seed = (name, kind) => ({title:name, kind, subtitle:null, href:'/'+name, secret:'not exposed'});
  const x = zipCatalogSuggestions([[seed('a','business'),seed('b','business')],[seed('c','event')]],2);
  assert.deepEqual(x.map(i=>i.title),['a','c']);
  assert.deepEqual(Object.keys(x[0]).sort(),['href','kind','subtitle','title']);
});
