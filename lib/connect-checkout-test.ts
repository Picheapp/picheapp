type TestPlan={slug:string; label:string; monthly_cents:number; listing_id:string; owner_id:string};
export const connectStripeTestConfig=(env:Record<string,string|undefined>=process.env)=>{
 const key=env.PICHEA_CONNECT_STRIPE_TEST_KEY?.trim();
 const host=env.VERCEL_URL?.trim();
 if(env.VERCEL_ENV!=='preview'||!key||!/^sk_test_[A-Za-z0-9_]+$/.test(key)||!host||!/^[a-z0-9-]+\.vercel\.app$/i.test(host)) return null;
 return {key,origin:'https://'+host};
};
export async function createConnectSubscriptionTest(plan:TestPlan, env:Record<string,string|undefined>=process.env, request=fetch){
 const cfg=connectStripeTestConfig(env);
 if(!cfg||!Number.isInteger(plan.monthly_cents)||plan.monthly_cents<100||plan.monthly_cents>1000000||
 !/^(individual|business|professional|corporate)$/.test(plan.slug)) return null;
 const body=new URLSearchParams({mode:'subscription',
   success_url:cfg.origin+'/panel/connect?test=complete',
   cancel_url:cfg.origin+'/planes#connect',
   client_reference_id:plan.owner_id,
   'line_items[0][quantity]':'1',
   'line_items[0][price_data][currency]':'usd',
   'line_items[0][price_data][product_data][name]':'PICHEA Connect (prueba) · '+plan.label,
   'line_items[0][price_data][recurring][interval]':'month',
   'line_items[0][price_data][unit_amount]':String(plan.monthly_cents),
   'metadata[purpose]':'pichea_connect_preview',
   'metadata[connect_listing_id]':plan.listing_id,
   'metadata[connect_plan]':plan.slug,
   'subscription_data[metadata][purpose]':'pichea_connect_preview',
   'subscription_data[metadata][connect_listing_id]':plan.listing_id,
   'subscription_data[metadata][connect_plan]':plan.slug
 });
 try{
  const response=await request('https://api.stripe.com/v1/checkout/sessions',{method:'POST',headers:{Authorization:'Bearer '+cfg.key},body});
  if(!response.ok) return null;
  const data=await response.json();
  if(data?.livemode!==false||typeof data?.url!=='string') return null;
  const u=new URL(data.url);
  return u.protocol==='https:'&&u.hostname==='checkout.stripe.com'&&!u.port&&!u.username&&!u.password ? u.href : null;
 }catch{return null;}
}
