import {test} from 'node:test';
import assert from 'node:assert/strict';
import { createConnectSubscriptionTest } from '../lib/connect-checkout-test.ts';
const p={slug:'business',label:'Business',monthly_cents:1999,listing_id:'sample',owner_id:'owner'};
const env={VERCEL_ENV:'preview',VERCEL_URL:'pichea-preview.vercel.app',PICHEA_CONNECT_STRIPE_TEST_KEY:'sk_test_key'};
test('blocks live environments and keys before calling Stripe',async()=>{
 const reject=async()=>{ throw Error('network not allowed'); };
 assert.equal(await createConnectSubscriptionTest(p,{...env,VERCEL_ENV:'production'},reject),null);
 assert.equal(await createConnectSubscriptionTest(p,{...env,PICHEA_CONNECT_STRIPE_TEST_KEY:'sk_live_key'},reject),null);
});
test('creates distinct monthly test checkout and never supplies a listing membership payment reference',async()=>{
 const init=async(url, req)=>{assert.equal(url,'https://api.stripe.com/v1/checkout/sessions');
 assert.equal(req.body.get('mode'),'subscription'); assert.equal(req.body.get('line_items[0][price_data][recurring][interval]'),'month');
 assert.equal(req.body.get('line_items[0][price_data][unit_amount]'),'1999');
 assert.equal(req.body.get('metadata[purpose]'),'pichea_connect_preview'); assert.equal(req.body.has('metadata[payment_id]'),false);
 return Response.json({livemode:false,url:'https://checkout.stripe.com/c/pay/session'});
 };
 assert.equal(await createConnectSubscriptionTest(p,env,init),'https://checkout.stripe.com/c/pay/session');
 assert.equal(await createConnectSubscriptionTest(p,env,async()=>Response.json({livemode:true,url:'https://checkout.stripe.com/c/pay/session'})),null);
});
