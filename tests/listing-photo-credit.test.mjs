import test from 'node:test';
import assert from 'node:assert/strict';
import { listingPhotoCredit } from '../lib/listing-photo-credit.ts';

test('preserves legacy Commons source without asserting a license', () => {
  const link = 'https://commons.wikimedia.org/wiki/File:Some_Photo.jpg';
  assert.deepEqual(listingPhotoCredit(link), { label: 'Wikimedia Commons', href: link });
});

test('labels verified URL format generically and preserves author-only credits as text', () => {
  const link = 'https://example.org/photo-info';
  assert.deepEqual(listingPhotoCredit(link), { label: 'Fuente original', href: link });
  assert.deepEqual(listingPhotoCredit('Ana Pérez'), { label: 'Ana Pérez', href: null });
});

test('discards malformed, credentialed or unsupported link-shaped credits', () => {
  for (const value of ['//example.org', 'javascript:alert(0)', 'http://example.org', 'https://x@example.org', 'https://localhost', 'https://127.0.0.1', 'https://example.org:4000/foo', 'https://', ''])
    assert.equal(listingPhotoCredit(value), null);
});

test('public credit pairs a new Commons attribution with its allowed license', () => {
  const source = 'https://commons.wikimedia.org/wiki/File:Some_Photo.jpg';
  const licenseUrl = 'https://creativecommons.org/licenses/by/4.0/';
  assert.deepEqual(listingPhotoCredit(JSON.stringify({v:'commons-v1',source,author:'Ana Pérez',license:'CC BY 4.0',licenseUrl})), {label:'Ana Pérez',href:source,license:'CC BY 4.0',licenseUrl});
  assert.equal(listingPhotoCredit(JSON.stringify({v:'commons-v1',source,author:'Ana Pérez',license:'CC BY 4.0',licenseUrl:'javascript:alert(0)'})),null);
});
