// node --experimental-strip-types --test tests/connect-commerce.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { quote, cents, secureUrl } from '../lib/commerce.ts';
const product = {
  id: 'x',
  name: 'Café',
  kind: 'Menú',
  stock: 2,
  price: 399,
  active: true,
  extras: [{ name: 'Leche', price: 50 }],
};
const local = { catalog: [product], active: true, tax: 1150 };
const cart = { x: { qty: 2, extras: [0], price: 1 } };
test('centavos, extras, impuesto y propina calculados desde el catálogo', () => {
  const bill = quote(local, cart, 100);
  assert.deepEqual([bill.subtotal, bill.tax, bill.total], [898, 103, 1101]);
  assert.equal(cents('4.99'), 499);
});
test('no permite productos ajenos, ocultos, extras duplicados ni cantidades falsas', () => {
  for (const bad of [
    {},
    { y: { qty: 1, extras: [] } },
    ...[-1, 0, 0.5, 3, '1'].map((qty) => ({ x: { qty, extras: [] } })),
    { x: { qty: 1, extras: [0, 0] } },
    { x: { qty: 1, extras: [1] } },
  ])
    assert.throws(() => quote(local, bad, 0));
  assert.throws(() => quote({ ...local, active: false }, cart, 0));
  assert.throws(() => quote({ ...local, catalog: [{ ...product, active: false }] }, cart, 0));
  for (const tip of [-1, 1.2, 10000]) assert.throws(() => quote(local, cart, tip));
  for (const v of ['-1', '3.333', 'NaN', '1e3']) assert.throws(() => cents(v));
});
test('solo enlaces web HTTPS', () => {
  for (const v of ['javascript:alert(1)', 'http://example.org', 'https://a@b.com', ''])
    assert.equal(secureUrl(v), '');
  assert.equal(secureUrl('https://example.org'), 'https://example.org/');
});
