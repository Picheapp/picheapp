import test from 'node:test';
import assert from 'node:assert/strict';
import { buscarDuplicados, comparar, datosQueFaltan } from '../lib/duplicados.mjs';
const f = (id, x = {}) => ({ id, name: 'Café Luna', town: 'Ponce', address: 'Ponce', phone: null, photo_url: null, claimed: false, owner_id: null, plan: 'free', lat: null, lng: null, created_at: '2026', ...x });

test('mismo nombre, pueblo y teléfono es repetida; otro teléfono es otra sucursal', () => {
  assert.equal(comparar(f('a', { phone: '7871234567' }), f('b', { name: 'CAFE LUNA', phone: '+1 787-123-4567' })), 'segura');
  assert.equal(comparar(f('a', { phone: '7871234567' }), f('b', { phone: '7879999999' })), null);
  assert.equal(comparar(f('a'), f('b')), 'posible');
  assert.equal(comparar(f('a'), f('b', { town: 'Caguas' })), null);
  assert.equal(comparar(f('a', { town: 'Puerto Rico' }), f('b', { town: 'Puerto Rico' })), null);
  assert.equal(comparar(f('a', { address: 'Calle Sol 12, Ponce' }), f('b', { address: 'Calle Luna 99, Ponce' })), null);
});
test('conserva la que tiene foto y nunca retira una ficha con dueño o plan pago', () => {
  const tel = { phone: '7871234567' };
  const r = buscarDuplicados([f('a', tel), f('b', { ...tel, photo_url: 'x' }), f('c', tel)]);
  assert.deepEqual(r.map((p) => [p.conservar.id, p.repetida.id, p.tipo]).sort(), [['b', 'a', 'segura'], ['b', 'c', 'segura']]);
  assert.equal(buscarDuplicados([f('a', { ...tel, owner_id: 'u' }), f('b', { ...tel, claimed: true })]).length, 0);
  assert.equal(buscarDuplicados([f('a', { ...tel, photo_url: 'x' }), f('b', { ...tel, plan: 'pro' })])[0].repetida.id, 'a');
});
test('pasa a la ficha conservada solo lo que le falta', () => {
  assert.deepEqual(datosQueFaltan(f('a', { phone: '1' }), f('b', { phone: '2', website: 'w', lat: 18, lng: -66 })), { website: 'w', lat: 18, lng: -66 });
  assert.deepEqual(datosQueFaltan(f('a', { owner_id: 'u' }), f('b', { website: 'w' })), {});
});
