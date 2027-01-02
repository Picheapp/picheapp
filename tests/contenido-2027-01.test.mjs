import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planear } from '../lib/contenido-plan.mjs';
import { listingPhotoCredit } from '../lib/listing-photo-credit.ts';

const datos = JSON.parse(readFileSync(new URL('../lib/contenido-2027-01.json', import.meta.url), 'utf8'));
const slugs = new Set([...readFileSync(new URL('../lib/data.ts', import.meta.url), 'utf8').matchAll(/slug: '([^']+)'/g)].map((m) => m[1]));
const todas = [...datos.lugares, ...datos.negocios];

test('cada ficha tiene categoría válida, pueblo, id único y ubicación en Puerto Rico', () => {
  assert.equal(new Set(todas.map((l) => l.id)).size, todas.length);
  for (const l of todas) {
    assert.ok(slugs.has(l.category), `${l.id}: ${l.category}`);
    assert.ok(l.name && l.type && l.town && l.about, l.id);
    if (l.lat !== null) assert.ok(l.lat > 17.8 && l.lat < 18.6 && l.lng > -68 && l.lng < -65.1, l.id);
  }
  for (const b of datos.negocios) assert.match(b.phone, /^(787|939)\d{7}$/);
});

test('toda foto tiene crédito visible y ninguna se repite', () => {
  const fotos = datos.lugares.filter((l) => l.photo);
  assert.equal(new Set(fotos.map((l) => l.photo)).size, fotos.length);
  for (const l of fotos) assert.ok(listingPhotoCredit(l.credit)?.href, l.id);
});

test('no duplica lo que ya existe y solo completa fotos de fichas sin dueño', () => {
  const l = { id: 'faro', name: 'Faro X', alias: ['el faro'], photo: 'p', credit: 'c', town: 'Rincón' };
  const b = { id: 'cafe', name: 'Café Y', phone: '7871234567', town: 'Ponce', lat: 18, lng: -66.6 };
  const d = { lugares: [l], negocios: [b] };
  const r = planear([{ id: 'viejo', name: 'El Faro', town: '', photo_url: null, claimed: false, owner_id: null }, { id: 'z', name: 'Otro', phone: '(787) 123-4567' }], d);
  assert.deepEqual(r, { nuevos: [], completa: [{ id: 'viejo', cambio: { photo_url: 'p', photo_credit: 'c' } }], repetidos: 2 });
  assert.equal(planear([{ id: 'viejo', name: 'El Faro', photo_url: null, claimed: true }], d).completa.length, 0);
  assert.equal(planear([{ id: 'c2', name: 'Cafe Y', town: 'Bayamón', lat: 18.4, lng: -66.15 }], d).nuevos.length, 2);
});
