import { individualConnectOffer, publicConnectMonthlyCents } from '@/lib/connect-public-pricing';
import Link from 'next/link';
import { connectStripeTestConfig } from '@/lib/connect-checkout-test';
import { db } from '@/lib/auth';
import { connectEnabled } from '@/lib/connect-server';
type Plan={slug:string;label:string;max_active_cards:number|null;monthly_cents:number|null};
const price=new Intl.NumberFormat('es-PR',{style:'currency',currency:'USD'});
export default async function ConnectPlans(){
 if(!connectEnabled()) return null;
 const c=db();
 const test=Boolean(connectStripeTestConfig());
 if(!c) return null;
 const {data,error}=await c.from('connect_plans').select('slug,label,max_active_cards,monthly_cents').eq('visible',true).order('sort_order');
 if(error||!data?.length) return null;
 return <section id="connect" className="section" aria-labelledby="connect-plans-title">
  <div className="section-title"><h2 id="connect-plans-title">Digital Card · Pichea Connect</h2></div>
  <p>Tarjetas digitales para tu equipo. Tu perfil básico sigue gratis: no tienes que pagar Pro ni Premium para añadir Connect.</p>
  <div className="plans-grid">{(data as Plan[]).map(p=><article key={p.slug} className="panel form">
   <h3>{p.label}</h3>
   <p>{p.slug===individualConnectOffer.slug ? <>{price.format(individualConnectOffer.monthlyCents/100)} al mes o {price.format(individualConnectOffer.annualCents/100)} al año</> : publicConnectMonthlyCents(p)===null?'Te cotizamos':price.format((publicConnectMonthlyCents(p) as number)/100)+' al mes'}</p>
   <p>{p.max_active_cards===null?'Perfiles personalizados':p.max_active_cards+' '+(p.max_active_cards===1?'perfil digital':'perfiles digitales')}</p>
   {test&&p.slug!==individualConnectOffer.slug&&p.monthly_cents!==null?<Link className="cta" href={'/panel/connect/suscripcion?plan='+encodeURIComponent(p.slug)}>Probar suscripción</Link>:<Link className="cta" href={'/tarjeta-digital?plan='+encodeURIComponent(p.slug)+'#inscribirme'}>{publicConnectMonthlyCents(p)===null?'Pedir cotización':'Solicitar '+p.label}</Link>}
  </article>)}</div>
  <p className="sub">{test?'Checkout de prueba. No genera cargos ni activa suscripciones.':'Te contactamos para activar tu plan. Enviar la solicitud es gratis.'}</p>
 <Link href="/tarjeta-digital">Probar la tarjeta</Link> · <Link href="/panel/connect">Administrar mis tarjetas</Link></section>;
}
