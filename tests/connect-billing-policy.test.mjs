import test from 'node:test';
import assert from 'node:assert/strict';
import { paidConnectTerm, connectBillingEnabled } from '../lib/connect-billing-policy.ts';
const mode={VERCEL_ENV:'production',PICHEA_CONNECT_BILLING_ENABLED:'1',STRIPE_SECRET_KEY:'sk_live_fixture'};
const now=1760000000;
const intent={attemptId:'52e1388c-91ed-4017-b70c-ca13f79e808f',cents:1999,seats:5};
const sub={id:'sub_example',livemode:true,status:'active',metadata:{purpose:'pichea_connect_billing',connect_attempt_id:intent.attemptId}};
const invoice={id:'in_example',livemode:true,status:'paid',currency:'usd',subscription:'sub_example',period_end:now+1000,amount_paid:1999,lines:{data:[{amount:1999,currency:'usd',quantity:1,period:{start:now-5,end:now+1000},type:'subscription',proration:false}]}};
test('production billing is opt-in and cannot use a test key',()=>{
 assert.equal(connectBillingEnabled(mode),true);
 assert.equal(connectBillingEnabled({...mode,STRIPE_SECRET_KEY:'sk_test_fixture'}),false);
 assert.equal(connectBillingEnabled({...mode,VERCEL_ENV:'preview'}),false);
 assert.equal(connectBillingEnabled({...mode,PICHEA_CONNECT_BILLING_ENABLED:'0'}),false);
});
test('only a matching paid Connect invoice with a valid term grants access',()=>{
 assert.deepEqual(paidConnectTerm(intent,sub,invoice,now),{subscriptionId:'sub_example',invoiceId:'in_example',paidThrough:now+1000,seats:5});
 for (const invoicePatch of [{status:'open'},{amount_paid:50},{subscription:'sub_other'},{livemode:false},{currency:'eur'},{lines:{data:[]}}]) {
  assert.equal(paidConnectTerm(intent,sub,{...invoice,...invoicePatch},now),null);
 }
 assert.equal(paidConnectTerm(intent,{...sub,status:'canceled'},invoice,now),null);
 assert.equal(paidConnectTerm(intent,{...sub,metadata:{purpose:'pichea_membership'}},invoice,now),null);
 assert.equal(paidConnectTerm(intent,sub,invoice,now+1200),null);
});
