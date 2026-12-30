import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { topicAmount } from '../lib/ai-business-booking.ts';
import { bookingSteps, listingKind } from '../lib/listing-kind.ts';
test('cada tipo de negocio pregunta lo suyo', () => {
  assert.equal(listingKind('restaurantes', 'day').kind, 'mesa');
  assert.equal(listingKind('barberias', 'slot').guests, null);
  assert.equal(listingKind('plomero', 'day').checkIn, false);
  assert.equal(listingKind('servicios-digitales', 'day').cta, 'Agendar consulta');
  assert.deepEqual(listingKind('hospedaje', 'range').unit, ['noche', 'noches']);
});
test('el tipo de reserva ajusta el perfil de la categoría', () => {
  assert.equal(listingKind('dealers', 'range').kind, 'renta');
  assert.equal(listingKind('alquileres', 'slot').kind, 'experiencia');
  assert.equal(listingKind('ferreterias', 'slot').kind, 'cita');
  assert.equal(listingKind('constructor', 'day').kind, 'general');
});
test('no hay pasos vacíos', () => {
  assert.deepEqual(bookingSteps('day', false), ['cuando', 'confirmar']);
  assert.deepEqual(bookingSteps('range', true), ['cuando', 'que', 'confirmar']);
});
test('todas las categorías principales y de servicios tienen perfil', () => {
  const data = readFileSync(new URL('../lib/data.ts', import.meta.url), 'utf8');
  const slugs = [...data.matchAll(/slug: '([^']+)'.*section: 'servicios'/g)].map((m) => m[1]);
  assert.ok(slugs.length > 20);
  for (const s of slugs) assert.notEqual(listingKind(s, 'day').kind, 'general', s);
});
test('la llamada gratis no hereda el precio de la ficha', () => {
  assert.equal(topicAmount('llamada'), null);
  assert.equal(topicAmount('superpack'), 499);
  assert.equal(topicAmount('ads'), undefined);
});
