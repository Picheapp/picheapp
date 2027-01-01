import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { canonicalListingId, collapseDuplicateListings, mergeListingRecords } from '../lib/listing-aliases.ts';
import { spanishListingAbout } from '../lib/listing-copy.ts';

test('duplicate listing slugs resolve to the kept record', () => {
  assert.equal(canonicalListingId('rompeolasbarandgrill-aguadilla-14a7d6'), 'rompeolas');
  assert.equal(canonicalListingId('crash-boat'), 'playa-crashboat');
  assert.equal(canonicalListingId('playa-flamenco-culebra'), 'playa-flamenco');
});

test('collapse keeps one card and fills empty fields from the copy', () => {
  const rows = collapseDuplicateListings([
    { id: 'rompeolas', name: 'Rompeolas', about: 'Mariscos', phone: null, photo_url: 'a.jpg' },
    { id: 'rompeolasbarandgrill-aguadilla-14a7d6', name: 'Rompeolas Bar & Grill', about: '', phone: '7870000000', photo_url: null },
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, 'rompeolas');
  assert.equal(rows[0].phone, '7870000000');
  assert.equal(rows[0].photo_url, 'a.jpg');
});

test('merge does not invent missing values', () => {
  const merged = mergeListingRecords({ id: 'playa-flamenco', about: 'Arena blanca', phone: null }, [{ id: 'playa-flamenco-culebra', about: 'Más texto', phone: null }]);
  assert.equal(merged.phone, null);
  assert.equal(merged.about, 'Arena blanca');
});

test('English beach copy is shown in Puerto Rican Spanish', () => {
  assert.match(spanishListingAbout('playa-jobos', 'Playa Jobos is one of the most popular surfing beaches', 'playas'), /surfing más populares/);
  assert.match(spanishListingAbout('cayo-caracoles', 'Cayo Caracoles is a mangrove patch', 'playas'), /mangle/);
});

test('SEO helpers stay in the repo for listings and social cards', () => {
  const seo = readFileSync(new URL('../lib/seo.ts', import.meta.url), 'utf8');
  assert.match(seo, /Restaurant/);
  assert.match(seo, /Beach/);
  assert.match(seo, /es_PR/);
  assert.match(seo, /canonical/);
});
