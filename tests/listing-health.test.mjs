import test from 'node:test';
import assert from 'node:assert/strict';
import { auditSearch, listingHealth } from '../lib/listing-health.ts';

test('audita la portada guardada sin interpretar la falta de foto como cierre', () => {
  const result = listingHealth({ name: 'Taller Bahía', town: 'Cataño', photo_url: null, gallery: ['https://images.example/pr.jpg'], verified: true });
  assert.equal(result.hasCover, false);
  assert.equal(result.galleryCount, 1);
  assert.equal(result.businessStatus, 'Por confirmar');
  assert.equal(new URL(result.images).searchParams.get('q'), 'Taller Bahía Cataño Puerto Rico');
  assert.equal(new URL(result.maps).searchParams.get('query'), 'Taller Bahía Cataño Puerto Rico');
});

test('acepta solo destinos web válidos y conserva el ID de lugar como referencia', () => {
  const result = listingHealth({ name: 'Café A & B', town: 'San Juan', website: 'cafeboricua.example/menu', photo_url: 'https://images.example/cover.jpg', google_place_id: 'ChIJabc_123' });
  assert.equal(result.hasCover, true);
  assert.equal(result.website, 'https://cafeboricua.example/menu');
  assert.equal(new URL(result.maps).searchParams.get('query_place_id'), 'ChIJabc_123');
  assert.equal(new URL(result.images).host, 'www.google.com');
  for (const website of ['javascript:alert(1)', 'https://user:p@host.example', 'file:///tmp/foto', '//host.example']) {
    assert.equal(listingHealth({ name:'N', website }).website,null);
  }
});

test('normaliza búsquedas y limita la paginación antes de construir consultas', () => {
  assert.deepEqual(auditSearch({ q: '  ab_% , ( c ) ', p: '0', vista: 'all' }), { q: 'ab c', page: 1, missingOnly: false });
  assert.deepEqual(auditSearch({ q: ['x'], p: '1e9', vista: undefined }), { q: '', page: 1, missingOnly: true });
  assert.equal(auditSearch({p:'99999'}).page,10000);
});
