import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeClassifiedFilters, matchesClassified, readClassifiedFacts, classifiedFactsText } from '../lib/classified-filters.ts';
import { dealBookingRequirement, isVoucherExpired } from '../lib/browse-offers.ts';

const car = { category: 'autos', title: 'Toyota Corolla 2019', description: '62,000 millas', town: 'Bayamón', price: 12400 };
const house = { category: 'bienes-raices', title: 'Casa en Toa Baja', description: '3 cuartos, 2 baños. Año 1991.', town: 'Toa Baja', price: 184000 };
test('classifies vehicles with known brands and explicit years without reading mileage as year', () => {
  assert.deepEqual(readClassifiedFacts(car), { brand: 'Toyota', year: 2019 });
  assert.deepEqual(readClassifiedFacts({ ...car, title: 'Toyota Corolla, 12019 millas', description: 'Año: 2011' }), { brand: 'Toyota', year: 2011 });
  assert.equal(readClassifiedFacts({ ...car, title: 'Camioneta usada', description: 'millaje 2019' }).year, undefined);
  assert.equal(readClassifiedFacts({ ...house, description: 'Se vende nítida; casa #3.' }).bedrooms, undefined);
});
test('domain filters only apply in their own category; comparisons reject unknown values', () => {
  const f = normalizeClassifiedFilters({ cat: 'autos', brand: 'Toyota', year: '2018', town: 'Bayamon', pmax: '15000', beds: '2' });
  assert.equal(matchesClassified(car, f), true);
  assert.equal(matchesClassified({ ...car, price: null }, f), false);
  assert.equal(matchesClassified({ ...car, title: 'Toyota Corolla 2009' }, f), false);
  assert.equal(matchesClassified(house, f), false);
  const homes = normalizeClassifiedFilters({ cat: 'bienes-raices', beds: '3', town: 'Toa Baja' });
  assert.equal(matchesClassified(house, homes), true);
  assert.equal(matchesClassified({ ...house, description: 'Linda casa' }, homes), false);
  assert.equal(normalizeClassifiedFilters({ cat: 'otros', year: '2019', brand: 'Toyota', beds: '3' }).year, undefined);
  assert.equal(classifiedFactsText(house), '3 cuartos');
});
test('filters reject repeated or invalid numeric / oversized parameters', () => {
  assert.equal(normalizeClassifiedFilters({ year: ['2010', '2019'], pmin: '-1' }).pmin, undefined);
  assert.equal(normalizeClassifiedFilters({ cat: 'autos', year: '2e3' }).year, undefined);
  assert.equal(matchesClassified({ ...car, town: 'Bayamón Oeste' }, normalizeClassifiedFilters({ town: 'Bayamon' })), false);
});
test('booking presentation does not infer reservation from mere mention or negatives', () => {
  assert.equal(dealBookingRequirement('Requiere reservación previa. Llama al negocio.'), 'required');
  assert.equal(dealBookingRequirement('No requiere reserva previa.'), 'not-required');
  assert.equal(dealBookingRequirement('Puedes reservar o presentar tu cupón.'), 'unspecified');
  assert.equal(dealBookingRequirement('Sin reserva. Requiere cita previa en feriados.'), 'unspecified');
});
test('date-only voucher expiration is local to Puerto Rico and malformed dates are ignored', () => {
  assert.equal(isVoucherExpired('2026-12-21', Date.parse('2026-12-22T03:59:59Z')), false);
  assert.equal(isVoucherExpired('2026-12-21', Date.parse('2026-12-22T04:00:00Z')), true);
  assert.equal(isVoucherExpired('not a date', Date.now()), false);
});
