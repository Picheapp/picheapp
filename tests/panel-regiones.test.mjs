import test from 'node:test';
import assert from 'node:assert/strict';
import { regiones, regionDe, agruparRegiones, acotarPanel } from '../lib/panel-regiones.ts';

test('el catálogo de regiones cubre los 78 municipios sin duplicados', () => {
  const all = Object.values(regiones).flatMap(x => x.municipios);
  assert.equal(all.length, 78);
  assert.equal(new Set(all).size, 78);
});

test('clasifica variantes y sectores explícitos sin inventar para un lugar desconocido', () => {
  assert.equal(regionDe(' Bayamon '), 'metro');
  assert.equal(regionDe('Condado, Puerto Rico'), 'metro');
  assert.equal(regionDe('Aguadilla'), 'oeste');
  assert.equal(regionDe('Ponce'), 'sur');
  assert.equal(regionDe('Isla Verde, Carolina'), 'metro');
  assert.equal(regionDe('Puerto Rico'), 'sin-region');
  assert.equal(regionDe('Ponce Viejo Irreal'), 'sin-region');
});

test('los filtros no pueden seleccionar fichas fuera del alcance del usuario', () => {
  const rows = [{id:'a',town:'San Juan'},{id:'b',town:'Rincón'},{id:'c',town:''}];
  assert.deepEqual(agruparRegiones(rows).map(x=>[x.region,x.count]), [['metro',1],['oeste',1],['sin-region',1]]);
  assert.deepEqual(acotarPanel(rows,'metro','b').items.map(x=>x.id),['a']);
  assert.equal(acotarPanel(rows,'metro','b').chosen,null);
  assert.equal(acotarPanel(rows,'bogus','extranjero').items.length,3);
  assert.equal(acotarPanel(rows,'oeste','b').chosen?.id,'b');
});
