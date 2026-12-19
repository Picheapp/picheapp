import test from 'node:test';
import assert from 'node:assert/strict';
import { openConnectCheckout } from '../lib/connect-billing-policy.ts';
const id='52e1388c-91ed-4017-b70c-ca13f79e808f';
const now=1760000000;
const attempt={id,cents:1999,label:'Business',expiresAt:now+2100};
const env={VERCEL_ENV:'production',PICHEA_CONNECT_BILLING_ENABLED:'1',STRIPE_SECRET_KEY:'sk_live_fixture'};
test('Connect uses a separate immutable monthly Checkout attempt and validates the Stripe result',async()=>{
 const result=await openConnectCheckout(attempt,env,async(url,opts)=>{
  assert.equal(url,'https://api.stripe.com/v1/checkout/sessions');
  assert.equal(opts.headers['Idempotency-Key'],'pichea-connect-'+id);
  const p=new URLSearchParams(opts.body);
  assert.equal(p.get('mode'),'subscription');
  assert.equal(p.get('line_items[0][price_data][unit_amount]'),'1999');
  assert.equal(p.get('line_items[0][price_data][recurring][interval]'),'month');
  assert.equal(p.get('metadata[purpose]'),'pichea_connect_billing');
  assert.equal(p.get('subscription_data[metadata][connect_attempt_id]'),id);
  assert.equal(p.has('metadata[payment_id]'),false);
  assert.match(p.get('success_url'),/^https:\/\/picheapp\.com\//);
  return Response.json({id:'cs_live_example',livemode:true,url:'https://checkout.stripe.com/c/pay/example'});
 },now);
 assert.deepEqual(result,{id:'cs_live_example',url:'https://checkout.stripe.com/c/pay/example'});
});
test('the live path will not send test credentials, expired attempts, or return untrusted redirects',async()=>{
 let calls=0; const never=()=>{calls++; throw new Error('Stripe must not be contacted');};
 assert.equal(await openConnectCheckout(attempt,{...env,STRIPE_SECRET_KEY:'sk_test_demo'},never,now),null);
 assert.equal(await openConnectCheckout({...attempt,expiresAt:now-10},env,never,now),null);
 assert.equal(calls,0);
 for(const j of [{id:'cs_live_example',livemode:false,url:'https://checkout.stripe.com/c/pay/example'},{id:'cs_live_example',livemode:true,url:'https://checkout.stripe.com.example.com/c/pay'}]){
  assert.equal(await openConnectCheckout(attempt,env,async()=>Response.json(j),now),null);
 }
});
