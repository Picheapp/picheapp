import test from 'node:test';
import assert from 'node:assert/strict';
import { RENTAL_TYPES, RENTAL_GROUPS, isRentalListing, rentalMatches } from '../lib/rental-types.ts';
import { getSubcategories, filterSubcategory } from '../lib/subcategories.ts';
const row = (id, type, name = id, category = 'alquileres') => ({ id, type, name, category });
const slugs = (r) => getSubcategories('alquileres', 'Alquileres', [r]).filter((g) => g.count).map((g) => g.slug);

test('cada tipo que se guarda al publicar cae solo en su categoría', () => {
  for (const r of RENTAL_TYPES) assert.deepEqual(slugs(row('x', r.type, 'Negocio')), [r.slug], r.type);
});
test('slugs únicos, grupos válidos y filas completas en Explorar', () => {
  assert.equal(new Set(RENTAL_TYPES.map((r) => r.slug)).size, RENTAL_TYPES.length);
  for (const g of RENTAL_GROUPS) assert.ok(RENTAL_TYPES.some((r) => r.group === g.key));
  assert.equal(RENTAL_TYPES.filter((r) => r.top).length % 4, 0);
});
test('las fichas actuales con tipo genérico se ubican por nombre, sin inventar', () => {
  assert.deepEqual(slugs(row('a', 'Alquiler', 'Bike Rental')), ['bicicletas']);
  assert.deepEqual(slugs(row('b', 'Alquiler', 'Casa de Playa con Piscina Privada')), ['hospedaje']);
  assert.deepEqual(slugs(row('c', 'Alquiler de autos', 'VS Car Rental by UNICO')), ['autos']);
  assert.deepEqual(slugs(row('d', 'Alquiler', 'Windy Hill')), []);
  assert.deepEqual(slugs(row('e', 'Alquiler de mesas y sillas', 'Casa de Fiestas')), ['sillas']);
});
test('Botes y Canchas entran solo si se alquilan', () => {
  const kayak = row('k', 'Botes', 'Condado Kayak Rental', 'botes');
  assert.ok(isRentalListing(kayak));
  assert.deepEqual(slugs(kayak), ['kayaks']);
  assert.equal(isRentalListing(row('t', 'Tours en kayak', 'Island Kayaking', 'botes')), false);
  assert.equal(isRentalListing(row('p', 'Cancha pública', 'Parque municipal', 'canchas')), false);
  assert.deepEqual(filterSubcategory('alquileres', 'Alquileres', [kayak], 'canam'), []);
});
test('la búsqueda de Explorar entiende variantes', () => {
  const find = (q) => RENTAL_TYPES.filter((r) => rentalMatches(r, q)).map((r) => r.slug);
  for (const q of ['canam', 'can am', 'Can-Am']) assert.deepEqual(find(q), ['canam']);
  assert.ok(find('limosina').includes('limusinas'));
  assert.ok(find('jeep').includes('suv'));
});
