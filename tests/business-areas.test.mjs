import test from 'node:test';
import assert from 'node:assert/strict';
import { AREA_TABS, cleanAreas, filterTabsByAreas, suggestAreas, visibleAreaTabs } from '../lib/business-areas.ts';
import { AREAS_SCHEMA } from '../lib/areas-db-schema.ts';

const TABS = ['resumen', 'servicio', 'restaurante', 'mesas', 'reservas', 'connect', 'ofertas', 'cupones', 'portafolio', 'tienda', 'eventos', 'facturas', 'equipo'].map((key) => ({ key }));
const keys = (l) => filterTabsByAreas(TABS, visibleAreaTabs(l)).map((t) => t.key);

test('limpia lo que llega del formulario', () => {
  assert.deepEqual(cleanAreas(['servicio', 'servicio', 'hackear', ' citas ']), ['servicio', 'citas']);
  assert.deepEqual(cleanAreas('connect'), ['connect']);
  assert.deepEqual(cleanAreas(null), []);
});

test('sugiere según la categoría', () => {
  assert.deepEqual(suggestAreas({ category: 'plomero' }), ['servicio', 'servicios', 'ofertas']);
  assert.deepEqual(suggestAreas({ category: 'restaurantes' }), ['restaurante', 'productos', 'ofertas']);
  assert.ok(suggestAreas({ category: 'barberias' }).includes('citas'));
  assert.ok(suggestAreas({ category: 'eventos' }).includes('eventos'));
});

test('sin escoger, el menú sigue como antes', () => {
  assert.deepEqual(keys([{ category: 'plomero', name: 'Handy Plumbing' }]), ['resumen', 'servicio', 'reservas', 'connect', 'ofertas', 'cupones', 'portafolio', 'tienda', 'eventos', 'facturas', 'equipo']);
  assert.deepEqual(keys([{ category: 'restaurantes' }]), ['resumen', 'restaurante', 'mesas', 'reservas', 'connect', 'ofertas', 'cupones', 'portafolio', 'tienda', 'eventos', 'facturas', 'equipo']);
  assert.deepEqual(keys([]).includes('restaurante'), true);
});

test('con herramientas escogidas, solo salen esas y lo básico', () => {
  assert.deepEqual(keys([{ category: 'plomero', modules: ['servicio', 'connect'] }]), ['resumen', 'servicio', 'connect', 'facturas', 'equipo']);
  const v = visibleAreaTabs([{ category: 'plomero', modules: ['citas'] }]);
  assert.equal(v.fieldService, false);
  assert.equal(v.restaurant, false);
  // Un negocio escogió y otro no: el otro usa su sugerencia.
  assert.deepEqual(keys([{ category: 'restaurantes', modules: ['restaurante'] }, { category: 'plomero' }]), ['resumen', 'servicio', 'restaurante', 'mesas', 'ofertas', 'cupones', 'portafolio', 'facturas', 'equipo']);
  assert.ok(!AREA_TABS.has('facturas'));
});

test('la columna nueva solo se añade', () => {
  assert.match(AREAS_SCHEMA, /add column if not exists modules text\[\]/);
  assert.ok(!/\b(drop|truncate)\b|delete from/i.test(AREAS_SCHEMA));
});
