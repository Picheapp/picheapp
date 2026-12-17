import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { verifyStripeSignature, paidCheckoutPayload } from '../lib/stripe-signature.mjs';

const secret = 'whsec_mock_for_local_tests_only';
const now = 1_700_000_000;
const id = 'b8828d9a-fdf7-443e-a051-f2693b5e5cb6';
const checkout = {
  object: 'checkout.session', mode: 'payment', id: 'cs_test_Mock100', livemode: false,
  payment_status: 'paid', currency: 'usd', amount_total: 100, client_reference_id: id,
  metadata: { payment_id: id },
};
const event = { type: 'checkout.session.completed', livemode: false, data: { object: checkout } };
const body = Buffer.from(JSON.stringify(event));
const signed = (t, bytes = body) => 't=' + t + ',v1=' +
  createHmac('sha256', secret).update(t + '.').update(bytes).digest('hex');

test('a signed $1 sandbox Checkout completed event is normalized', () => {
  assert.equal(verifyStripeSignature(body, signed(now), secret, now), true);
  assert.deepEqual(paidCheckoutPayload(event, false), {
    p_payment_id: id, p_session_id: checkout.id, p_livemode: false, p_amount_total: 100, p_currency: 'usd',
  });
});
test('bad signature, changed body, missing secret, stale and future signatures do not validate', () => {
  assert.equal(verifyStripeSignature(body, null, secret, now), false);
  assert.equal(verifyStripeSignature(body, signed(now), '', now), false);
  assert.equal(verifyStripeSignature(body, signed(now, Buffer.from('{}')), secret, now), false);
  assert.equal(verifyStripeSignature(body, signed(now - 301), secret, now), false);
  assert.equal(verifyStripeSignature(body, signed(now + 301), secret, now), false);
});
test('Stripe secret rotation can send multiple signatures', () => {
  assert.equal(verifyStripeSignature(body, signed(now) + ',v1=' + '0'.repeat(64), secret, now), true);
});
test('unpaid, wrong mode, wrong currency and mismatched payment references do not fulfill', () => {
  for (const patch of [{ payment_status: 'unpaid' }, { livemode: true },
    { currency: 'eur' }, { metadata: { payment_id: 'other' } }, { amount_total: 0 }]) {
    assert.equal(paidCheckoutPayload({ ...event, data: { object: { ...checkout, ...patch } } }, false), null);
  }
  assert.equal(paidCheckoutPayload(event, true), null);
});
test('delayed paid Checkout is recognized but unrelated events are ignored', () => {
  assert.notEqual(paidCheckoutPayload({ ...event, type: 'checkout.session.async_payment_succeeded' }, false), null);
  assert.equal(paidCheckoutPayload({ ...event, type: 'checkout.session.expired' }, false), null);
});
