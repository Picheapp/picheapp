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
  <div className="section-title"><h2 id="connect-plans-title">Digital Card</h2></div>
  <p>Tarjetas para negocios, proveedores de servicios, gerentes y empleados. Comparte por QR, guarda contactos y da seguimiento desde el CRM. Tu listing básico sigue gratis: no tienes que pagar Pro ni Premium para añadir Digital Card.</p>
  <div className="plans-grid">{(data as Plan[]).map(p=><article key={p.slug} className="panel form">
   <h3>{p.label}</h3>
   <p>{p.monthly_cents===null?'Cotización':price.format(p.monthly_cents/100)+' al mes'}</p>
   <p>{p.max_active_cards===null?'Perfiles personalizados':p.max_active_cards+' '+(p.max_active_cards===1?'perfil digital':'perfiles digitales')}</p>
   {test&&p.monthly_cents!==null?<Link className="cta" href={'/panel/connect/suscripcion?plan='+encodeURIComponent(p.slug)}>Probar suscripción</Link>:<Link className="cta" href="/panel/connect">Ver en mi panel</Link>}
  </article>)}</div>
  <p className="sub">{test?'Checkout de prueba. No genera cargos ni activa suscripciones.':'Piloto con activación manual. La compra online aún no está habilitada.'}</p>
 </section>;
}
