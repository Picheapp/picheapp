import { notFound } from 'next/navigation';
import Link from 'next/link';
import { db, requireSys } from '@/lib/auth';
import { connectEnabled } from '@/lib/connect-server';
import { setLeadHandled } from '@/app/actions/connect-leads';
import { DashHero, Notice, Sec } from '@/components/Dash';
import { configureConnectPilot,setConnectBrandAccess,updateConnectPlan } from '@/app/actions/connect';
export const dynamic='force-dynamic';
export const metadata={title:'Super Admin · PICHEA Connect'};
type Plan={slug:string;label:string;max_active_cards:number|null;monthly_cents:number|null;visible:boolean};
export default async function ConnectAdmin({searchParams}:{searchParams:Promise<{ok?:string;error?:string;listing?:string}>}){
 if(!connectEnabled()) notFound();
 const s=await requireSys(), c=db(), sp=await searchParams;
 const selected=typeof sp.listing==='string'?sp.listing.trim().slice(0,120):'';
 const selectedAccount=selected&&c?await c.from('connect_accounts').select('listing_id,public_slug,max_active_cards,enabled').eq('listing_id',selected).maybeSingle():null;
 const {data,error}=await c?.from('connect_plans').select('slug,label,max_active_cards,monthly_cents,visible').order('sort_order')??{data:[],error:null};
 const {data:leads}=await c?.from('connect_leads').select('id,name,business,phone,email,plan,source,handled,created_at').order('handled').order('created_at',{ascending:false}).limit(100)??{data:null};
 return <>
  <DashHero title="PICHEA Connect" subtitle="Super Admin · Acceso y planes" s={s} active="/sistema" back="/sistema"/>
  <Sec title="Tarjetas y membresías">
    <div className="panel form">
      <Link href="/sistema/connect/tarjetas" className="cta">Buscar y administrar tarjetas</Link>
      <Link href="/admin?tab=pagos">Pagos y membresías de Pichea</Link>
      <Link href="/sistema?tab=ajustes">Configuración de planes de Pichea</Link>
    </div>
  </Sec>
  {sp.ok&&<Notice>{String(sp.ok).slice(0,180)}</Notice>}
  {sp.error&&<Notice kind="err">{String(sp.error).slice(0,180)}</Notice>}
  {error&&<Notice kind="err">El catálogo todavía no está disponible en este entorno.</Notice>}
  {leads&&<div id="solicitudes"><Sec title={'Solicitudes de tarjeta: '+leads.filter(x=>!x.handled).length+' por atender'}>
   {!leads.length&&<p>Todavía no hay solicitudes de la página /tarjeta-digital.</p>}
   {(leads as {id:string;name:string;business:string;phone:string;email:string|null;plan:string|null;source:string|null;handled:boolean;created_at:string}[]).map(x=><article key={x.id} className="panel form">
    <div><strong>{x.business}</strong><p className="sub">{[x.name,x.email,x.plan&&'Plan '+x.plan,x.source&&'Vino de '+x.source,new Date(x.created_at).toLocaleDateString('es-PR',{timeZone:'America/Puerto_Rico'})].filter(Boolean).join(' · ')}</p></div>
    <a href={'https://wa.me/'+x.phone.slice(1)}>WhatsApp {x.phone}</a>
    <form action={setLeadHandled}><input type="hidden" name="id" value={x.id}/><input type="hidden" name="handled" value={x.handled?'no':'yes'}/><button className="cta" type="submit">{x.handled?'Marcar por atender':'Marcar atendida'}</button></form>
   </article>)}
  </Sec></div>}
  <div id="membresia-connect"><Sec title="Activación manual por listing">
   <form action={configureConnectPilot} className="form panel">
    <label className="field">ID del listing<input name="listing_id" maxLength={120} defaultValue={selected} required/></label>
    <label className="field">Enlace del negocio<input name="slug" defaultValue={selectedAccount?.data?.public_slug??''} placeholder="mi-negocio" pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={60} required/></label>
    <label className="field">Tarjetas activas permitidas<input name="max_active_cards" type="number" defaultValue={selectedAccount?.data?.max_active_cards??1} min={1} max={1000} required/></label>
    <label className="field">Acceso<select name="enabled" defaultValue={selectedAccount?.data?.enabled?'yes':'no'}><option value="no">Desactivado</option><option value="yes">Activado</option></select></label>
    <button type="submit" className="cta">Guardar acceso</button>
    <p className="sub">El acceso manual no crea pagos ni cambia el plan del listing.</p>
   </form>
  </Sec>
  </div>
  <Sec title="Marca propia">
   <form action={setConnectBrandAccess} className="form panel">
    <label className="field">ID del listing<input name="listing_id" maxLength={120} required/></label>
    <label className="field">Marca propia<select name="allowed" defaultValue="yes"><option value="yes">Activada</option><option value="no">Desactivada</option></select></label>
    <button type="submit" className="cta">Guardar marca propia</button>
    <p className="sub">Actívala a los negocios que pagan Connect. Su logo y color salen en las tarjetas y en Apple Wallet. Si la quitas, su diseño se guarda por si vuelven.</p>
   </form>
  </Sec>
  <Sec title="Catálogo de suscripciones" last>
   <p>Los precios son solo del complemento Connect. El listing básico sigue gratis. <Link href="/planes#connect">Ver catálogo de cara al cliente</Link></p>
   {((data??[]) as Plan[]).map(p=><form className="form panel" action={updateConnectPlan} key={p.slug}>
    <input type="hidden" name="slug" value={p.slug}/>
    <label className="field">Nombre del plan<input name="label" defaultValue={p.label} maxLength={60} required/></label>
    {p.slug!=='enterprise' ? <>
     <label className="field">Perfiles digitales<input name="max_active_cards" type="number" min={1} max={1000} defaultValue={p.max_active_cards??1} required/></label>
     <label className="field">Precio mensual en USD<input name="monthly_dollars" type="number" min={1} max={10000} step="0.01" defaultValue={(p.monthly_cents??0)/100} required/></label>
    </> : <p>Precio y volumen por cotización.</p>}
    <label className="field">Visibilidad<select name="visible" defaultValue={p.visible?'yes':'no'}><option value="yes">Visible</option><option value="no">Oculto</option></select></label>
    <button type="submit" className="cta">Guardar plan</button>
   </form>)}
  </Sec>
 </>;
}
