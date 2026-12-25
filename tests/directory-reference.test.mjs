import test from 'node:test';
import assert from 'node:assert/strict';
import { publicUrl, siteSections } from '../lib/public-sections.ts';
import { rentalRate } from '../lib/rental-rate.ts';

test('las secciones usan rutas únicas y canónicas del sitio público', () => {
  assert.equal(publicUrl('/'), 'https://picheapp.com/');
  assert.equal(new Set(siteSections.map(s=>s.path)).size, siteSections.length);
  for (const s of siteSections) assert.match(publicUrl(s.path), /^https:\/\/picheapp\.com\/[a-z/-]+$/);
  assert.ok(siteSections.some(s=>s.path==='/noticias'));
});
test('tarifas de alquiler usan solo precios positivos y unidades de reserva conocidas', () => {
  assert.deepEqual(rentalRate({ booking_mode:'range',bookable:true,price_day:100,price_weekend:140,price_from:80 }), { label:'Desde $100 / noche o día', marker:'$100+' });
  assert.deepEqual(rentalRate({ booking_mode:'slot',bookable:true,price_from:40 }), { label:'Desde $40 / turno', marker:'$40+' });
  assert.equal(rentalRate({ booking_mode:'range',bookable:true,price_day:null,price_weekend:100,price_from:80 }),null);
  assert.equal(rentalRate({ booking_mode:'range',bookable:true,price_day:-5 }),null);
  assert.equal(rentalRate({ booking_mode:'day',bookable:false,price_from:40 }),null);
});
