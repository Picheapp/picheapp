import test from 'node:test';
import assert from 'node:assert/strict';
import { compareAutoAskingPrices, readComparableAuto, AUTO_PRICE_MIN_SELLERS } from '../lib/auto-price-comparison.ts';

const now = Date.parse('2026-12-21T00:00:00Z');
const description = 'Marca: Toyota\nModelo: Corolla\nVersión: LE\nAño: 2022\nCondición: usado bueno\nMillaje: 40,000 mi';
const listing = (id, changes = {}) => ({
  id: String(id),
  owner_id: 'seller-' + String(id),
  category: 'autos',
  status: 'approved',
  title: 'Toyota Corolla 2022',
  description,
  price: 20000,
  created_at: '2026-12-10T12:00:00Z',
  photo_url: null,
  ...changes,
});
const target = listing('target', { price: 16500 });
const candidates = Array.from({ length: AUTO_PRICE_MIN_SELLERS }, (_, i) => listing(i, { price: i === 0 ? 19500 : 20000 }));

test('compara solo precios anunciados y expone muestra, mediana y periodo', () => {
  assert.deepEqual(compareAutoAskingPrices(target, candidates, now), {
    count: AUTO_PRICE_MIN_SELLERS,
    median: 20000,
    belowPercent: 17,
    days: 90,
  });
  assert.equal(compareAutoAskingPrices(listing('target', { price: 19500 }), candidates, now), null);
  assert.equal(compareAutoAskingPrices(listing('target', { price: 1000 }), candidates, now), null);
});

test('se abstiene ante datos faltantes, conflictivos, reparaciones y pagos parciales', () => {
  assert.ok(readComparableAuto(target, now));
  for (const item of [
    listing(1, { description: description.replace('Millaje: 40,000 mi', '') }),
    listing(1, { description: description.replace('Versión: LE', '') }),
    listing(1, { description: description + '\nMillas: 50,000 mi' }),
    listing(1, { description: description + '\nCon pronto de $3000' }),
    listing(1, { description: description + '\nTítulo salvage' }),
    listing(1, { description: description.replace('2022', '2021') }),
    listing(1, { price: -1 }),
    listing(1, { owner_id: null }),
  ]) assert.equal(readComparableAuto(item, now), null);
});

test('excluye versiones, condición y millaje incompatibles, anuncios viejos, ventas y otros rubros', () => {
  const incomplete = candidates.slice(1);
  const unsuitable = [
    listing('trim', { description: description.replace('Versión: LE', 'Versión: XSE') }),
    listing('model', { description: description.replace('Modelo: Corolla', 'Modelo: Camry') }),
    listing('make', { title: 'Honda Corolla 2022', description: description.replace('Marca: Toyota', 'Marca: Honda') }),
    listing('anio', { title: 'Toyota Corolla 2023', description: description.replace('Año: 2022', 'Año: 2023') }),
    listing('condition', { description: description.replace('usado bueno', 'usado excelente') }),
    listing('mileage', { description: description.replace('40,000', '90,000') }),
    listing('sold', { status: 'sold' }),
    listing('old', { created_at: '2026-07-01T12:00:00Z' }),
    listing('pending', { status: 'pending' }),
    listing('furniture', { category: 'hogar' }),
  ];
  assert.equal(compareAutoAskingPrices(target, [...incomplete, ...unsuitable], now), null);
});

test('no cuenta anuncio, dueño o portada duplicados para alcanzar el umbral', () => {
  const base = candidates.slice(1);
  assert.equal(compareAutoAskingPrices(target, [...base, target, listing('same seller', { owner_id: target.owner_id }), base[0], listing('duplicate owner', { owner_id: base[0].owner_id })], now), null);
  const withPhoto = listing('photo', { photo_url: 'https://pics.example/auto.jpg?original=1' });
  assert.equal(compareAutoAskingPrices(target, [...base.slice(1), withPhoto, listing('photo dup', { photo_url: 'https://pics.example/auto.jpg?resize=1' })], now), null);
});

test('normaliza etiquetas bilingües, condición y km sin adivinar', () => {
  const item = listing('km', { description: 'Make: Toyota\nModel: Corolla\nTrim: LE\nYear: 2022\nCondition: Good\nOdometer: 64374 km' });
  assert.equal(readComparableAuto(item, now)?.miles, 40000);
});
