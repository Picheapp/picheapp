import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connectStripeTestConfig } from '@/lib/connect-checkout-test';
import { connectEnabled, validSlug } from '@/lib/connect-server';
import { db, requireSession, money } from '@/lib/auth';
import { startConnectSubscriptionTest } from '@/app/actions/connect';
import PanelShell from '../../PanelShell';
import { Sec } from '@/components/Dash';
export const dynamic='force-dynamic';
export default async function ConnectTestPage({searchParams}:{searchParams:Promise<{plan?:string}>}){
 if(!connectEnabled()||!connectStripeTestConfig()) notFound();
 const plan=(await searchParams).plan;
 if(typeof plan!=='string'||!validSlug(plan)) notFound();
 const s=await requireSession('/panel/connect/suscripcion?plan='+encodeURIComponent(plan)),c=db();
 if(!c) notFound();
 const [catalog,owned]=await Promise.all([
  c.from('connect_plans').select('slug,label,monthly_cents').eq('slug',plan).eq('visible',true).maybeSingle(),
  c.from('listings').select('id,name').eq('owner_id',s.user.id).eq('status','approved').limit(100)
 ]);
 if(!catalog.data||catalog.data.monthly_cents===null) notFound();
 const listings=(owned.data??[]) as {id:string;name:string}[];
 return <PanelShell se={s} tab="connect" subtitle="Checkout de prueba de PICHEA Connect">
  <Sec title={catalog.data.label+' · '+money(catalog.data.monthly_cents/100)+'/mes'} last>
   <p>Solo test de Stripe. No uses una tarjeta real. El checkout no activa el add-on, no cambia la membresía y no cobra.</p>
   {listings.length===0 ? <Link href="/publicar">Publicar tu listing gratis</Link> :
    <form className="form panel" action={startConnectSubscriptionTest}>
     <input type="hidden" name="plan" value={catalog.data.slug}/>
     <label className="field">Selecciona tu listing<select name="listing_id">{listings.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
     <button type="submit" className="cta">Abrir checkout de prueba</button>
    </form>}
  </Sec>
 </PanelShell>;
}
