import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

const src = readFileSync(new URL('../lib/adCheckoutTest.ts', import.meta.url), 'utf8');
const { sandboxKey, paidSandboxSession, createAdTestCheckout } = await import(
  'data:text/javascript;base64,' + Buffer.from(stripTypeScriptTypes(src)).toString('base64')
);
test('requires an explicit, non-production test key', () => {
  assert.equal(sandboxKey({}, 'preview'), null);
  assert.equal(sandboxKey({ PICHEA_AD_STRIPE_TEST_KEY: 'sk_live_x' }, 'preview'), null);
  assert.equal(sandboxKey({ STRIPE_SECRET_KEY: 'sk_test_other' }, 'preview'), null);
  assert.equal(sandboxKey({ PICHEA_AD_STRIPE_TEST_KEY: 'sk_test_abc' }, 'production'), null);
  assert.equal(sandboxKey({ PICHEA_AD_STRIPE_TEST_KEY: 'sk_test_abc' }, 'preview'), 'sk_test_abc');
});
test('only a paid completed sandbox session for this signed-in customer succeeds', () => {
  const session = { livemode: false, mode: 'payment', status: 'complete', payment_status: 'paid', client_reference_id: 'user-a', metadata: { purpose: 'pichea_ad_preview' } };
  assert.equal(paidSandboxSession({ ...session, livemode: true }, 'user-a'), false);
  assert.equal(paidSandboxSession({ ...session, payment_status: 'unpaid' }, 'user-a'), false);
  assert.equal(paidSandboxSession({ ...session, metadata: {} }, 'user-a'), false);
  assert.equal(paidSandboxSession(session, 'user-b'), false);
  assert.equal(paidSandboxSession(session, 'user-a'), true);
});
test('checkout is created only in preview, and stays separate from real payment fulfillment', async (t) => {
  const keys = ['VERCEL_ENV', 'VERCEL_URL', 'PICHEA_AD_STRIPE_TEST_KEY'];
  const backup = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const key of keys) {
      if (backup[key] === undefined) delete process.env[key];
      else process.env[key] = backup[key];
    }
  });
  let answer = { livemode: false, url: 'https://checkout.stripe.com/c/pay/example' };
  const fetch = t.mock.method(globalThis, 'fetch', async (url, req) => {
    assert.equal(url, 'https://api.stripe.com/v1/checkout/sessions');
    assert.equal(req.headers.Authorization, 'Bearer sk_test_Example');
    assert.equal(req.body.get('line_items[0][price_data][unit_amount]'), '2345');
    assert.equal(req.body.get('metadata[purpose]'), 'pichea_ad_preview');
    assert.equal(req.body.has('metadata[payment_id]'), false);
    assert.equal(req.body.get('success_url'), 'https://pichea-test.vercel.app/panel/anuncios?prueba={CHECKOUT_SESSION_ID}');
    return Response.json(answer);
  });
  process.env.PICHEA_AD_STRIPE_TEST_KEY = 'sk_test_Example';
  process.env.VERCEL_ENV = 'production';
  process.env.VERCEL_URL = 'pichea-test.vercel.app';
  assert.equal(await createAdTestCheckout('Anuncio', 23.45, 'user-a'), null);
  assert.equal(fetch.mock.callCount(), 0);
  process.env.VERCEL_ENV = 'preview';
  assert.equal(await createAdTestCheckout('Anuncio', 23.45, 'user-a'), answer.url);
  answer = { ...answer, livemode: true };
  assert.equal(await createAdTestCheckout('Anuncio', 23.45, 'user-a'), null);
  answer = { livemode: false, url: 'https://example.com/fake-checkout' };
  assert.equal(await createAdTestCheckout('Anuncio', 23.45, 'user-a'), null);
});
