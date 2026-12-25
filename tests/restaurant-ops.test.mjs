import test from 'node:test';
import assert from 'node:assert/strict';
import { orderMode, selectedRestaurant, storeOrdersHref } from '../lib/restaurant-ops.ts';

test('nunca selecciona una ficha ajena por URL', ()=>{
 const own=[{id:'local-a'},{id:'local-b'}];
 assert.equal(selectedRestaurant(own,'otra-sucursal')?.id,'local-a');
 assert.equal(selectedRestaurant(own,'local-b')?.id,'local-b');
 assert.equal(selectedRestaurant([], 'local-a'),undefined);
});
test('separa entrega propia y recogido sin convertir valores desconocidos en entregas', ()=>{
 assert.equal(orderMode('delivery'),'delivery');
 assert.equal(orderMode('pickup'),'pickup');
 assert.equal(orderMode('entrega'),'all');
 assert.equal(storeOrdersHref('local & costa','delivery'),'/panel/tienda?tab=pedidos&negocio=local+%26+costa&modo=delivery');
});
