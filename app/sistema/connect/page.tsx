import SubShell from '@/components/panel/SubShell';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import ConnectLookup from '@/components/connect/ConnectLookup';
import { db, requireSys } from '@/lib/auth';
import { WHATSAPP_OFFER } from '@/lib/connect-promo-code';
import { connectEnabled } from '@/lib/connect-server';
import { approveGratisGroup } from '@/app/actions/connect-gratis-group';
import { setLeadHandled } from '@/app/actions/connect-leads';
import { Notice, Sec } from '@/components/Dash';
import Steps from '@/components/connect/Steps';
import AdminOverview from '@/components/connect/AdminOverview';
import css from '@/components/connect/panel.module.css';
import { configureConnectPilot,setConnectBrandAccess,updateConnectPlan } from '@/app/actions/connect';
import { activatePromoSchema, saveConnectPromo, setConnectPromoActive } from '@/app/actions/connect-promo';
export const dynamic='force-dynamic';
export const metadata={title:'Super Admin · PICHEA Connect'};
type Plan={slug:string;label:string;max_active_cards:number|null;monthly_cents:number|null;visible:boolean};
export default async function ConnectAdmin({searchParams}:{searchParams:Promise<{ok?:string;error?:string;listing?:string;q?:string;estado?:string;p?:string}>}){
 if(!connectEnabled()) notFound();
 const s=await requireSys(), c=db(), sp=await searchParams;
 const selected=typeof sp.listing==='string'?sp.listing.trim().slice(0,120):'';
 const selectedAccount=selected&&c?await c.from('connect_accounts').select('listing_id,public_slug,max_active_cards,enabled').eq('listing_id',selected).maybeSingle():null;
 const selectedListing=selected&&c?await c.from('listings').select('id,name,town,owner_id').eq('id',selected).maybeSingle():null;
 const suggestedSlug=selectedListing?.data?.name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60).replace(/-$/,'') ?? '';
 const q=typeof sp.q==='string'?sp.q.replace(/[^\p{L}\p{N} -]+/gu,' ').trim().slice(0,80):'';
 const estado=sp.estado==='activo'||sp.estado==='pausado'?sp.estado:'';
 const page=Math.max(1,Math.min(10000,Number.parseInt(typeof sp.p==='string'?sp.p:'')||1));
 const per=24, from=(page-1)*per;
 const base='/sistema/connect';
 const pageLink=(p:number)=>base+'?'+new URLSearchParams({q,estado,p:String(p),paso:'membresias'}).toString();
 const filtered=c?.from('connect_accounts').select('listing_id,public_slug,max_active_cards,enabled,activated_owner_id,listings!inner(name,town,owner_id)',{count:'exact'})
   .order('listing_id').range(from,from+per-1);
 if(q) filtered?.ilike('listings.name','%'+q+'%');
 if(estado) filtered?.eq('enabled',estado==='activo');
 const [catalog,members,activeAccounts,totalCards,publicCards,openLeads,allAccounts]=await Promise.all([
   c?.from('connect_plans').select('slug,label,max_active_cards,monthly_cents,visible').order('sort_order'),
   filtered,
   c?.from('connect_accounts').select('listing_id',{count:'exact',head:true}).eq('enabled',true),
   c?.from('connect_cards').select('id',{count:'exact',head:true}),
   c?.from('connect_public_cards').select('id',{count:'exact',head:true}),
   c?.from('connect_leads').select('id',{count:'exact',head:true}).eq('handled',false),
   c?.from('connect_accounts').select('listing_id',{count:'exact',head:true}),
 ]);
 const {data,error}=catalog??{data:[],error:null};
 const directory=(members?.data??[]) as unknown as {listing_id:string;public_slug:string;max_active_cards:number;enabled:boolean;activated_owner_id:string;listings:{name:string;town:string;owner_id:string|null}|null}[];
 const [promoRes,redeemRes]=c?await Promise.all([
   c.from('connect_promo_codes').select('code,label,max_active_cards,active,expires_at,max_uses,uses,free_days').order('created_at'),
   c.from('connect_promo_redemptions').select('code,listing_id,created_at,free_until,ended_at,listings(name)').order('created_at',{ascending:false}).limit(20),
 ]):[null,null];
 type Promo={code:string;label:string;max_active_cards:number;active:boolean;expires_at:string|null;max_uses:number|null;uses:number;free_days:number};
 const promos=(promoRes?.data??[]) as Promo[], redeemed=(redeemRes?.data??[]) as unknown as {code:string;listing_id:string;created_at:string;free_until:string|null;ended_at:string|null;listings:{name:string}|null}[];
 const prDay=(iso:string)=>new Date(iso).toLocaleDateString('en-CA',{timeZone:'America/Puerto_Rico'});
 const {data:leads}=await c?.from('connect_leads').select('id,name,business,phone,email,plan,source,handled,created_at').order('handled').order('created_at',{ascending:false}).limit(100)??{data:null};
 return <SubShell base="/sistema" tab="connect" subtitle="Membresías, solicitudes, códigos y catálogo">
  {sp.ok&&<Notice>{String(sp.ok).slice(0,180)}</Notice>}
  {sp.error&&<Notice kind="err">{String(sp.error).slice(0,180)}</Notice>}
  {error&&<Notice kind="err">El catálogo todavía no está disponible en este entorno.</Notice>}
  <div className={css.wrap}>
  <Steps label="Menú de Connect para admin" start={selected?'activar':'resumen'}
   alias={{membresias:'membresias',solicitudes:'solicitudes',codigos:'codigos','membresia-connect':'activar',catalogo:'catalogo'}} steps={[
   {key:'resumen',label:'Resumen',icon:'grid',hint:'Todo en una vista',content:<AdminOverview base={base} accounts={activeAccounts?.count??null} accountsTotal={allAccounts?.count??null} cards={totalCards?.count??null} publicCards={publicCards?.count??null} openLeads={openLeads?.count??null}
     leads={((leads??[]) as {id:string;name:string;business:string;phone:string;handled:boolean;created_at:string;plan:string|null}[])} redeemed={redeemed} promosActive={promos.filter(p=>p.active).length}/>},
   {key:'membresias',label:'Membresías',icon:'idcard',hint:(members?.count??0)+' cuentas',content:<><div id="membresias"><Sec title="Membresías de Connect">
    <p className="sub">Estas son las cuentas de acceso manual a Connect. El cupo no confirma un plan pagado. El catálogo de Connect y los pagos de Pichea se administran por separado.</p>
    <ConnectLookup view="access"/>
    <form action={base} className="panel form">
      <input type="hidden" name="paso" value="membresias"/>
      <label className="field">Estado de acceso<select name="estado" defaultValue={estado}>
        <option value="">Todos</option><option value="activo">Habilitado</option><option value="pausado">Deshabilitado</option>
      </select></label>
      <button className="btn-s" type="submit">Filtrar membresías</button>
    </form>
    <div className="row gap-8" style={{flexWrap:'wrap'}}>
      <Link href={base+"?paso=activar"} className="btn-s ghost">Activar o ajustar cupos</Link>
      <Link href="/admin?tab=pagos" className="btn-s ghost">Pagos de Pichea</Link>
      <Link href="/sistema?tab=ajustes" className="btn-s ghost">Planes de Pichea</Link>
    </div>
    {members?.error ? <p role="alert">No se pudo cargar la lista de membresías.</p> : <>
      <p className="sub">{members?.count??0} cuentas · Página {page}</p>
      {!directory.length && <p>No hay cuentas que coincidan.</p>}
      {directory.map(a=><article className="panel form" key={a.listing_id}>
         <strong>{a.listings?.name??a.listing_id}</strong>
         <p className="sub">{a.listings?.town} · {a.enabled ? a.listings?.owner_id===a.activated_owner_id ? 'Acceso manual activo' : 'Revisar titular de la cuenta' : 'Acceso deshabilitado'} · Cupo: {a.max_active_cards}</p>
         <div className="row gap-8" style={{flexWrap:'wrap'}}>
          <Link className="btn-s ghost" href={'/sistema/connect/tarjetas?listing='+encodeURIComponent(a.listing_id)}>Ver tarjetas</Link>
          <Link className="btn-s ghost" href={base+'?listing='+encodeURIComponent(a.listing_id)+'&paso=activar'}>Administrar acceso</Link>
         </div>
      </article>)}
      <nav aria-label="Páginas de membresías" className="row gap-8">
        {page>1&&<Link href={pageLink(page-1)}>Anterior</Link>}
        {(members?.count??0)>from+per&&<Link href={pageLink(page+1)}>Siguiente</Link>}
      </nav>
    </>}
  </Sec></div>
</>},
   {key:'solicitudes',label:'Solicitudes',icon:'users',hint:(openLeads?.count??0)+' por atender',alert:(openLeads?.count??0)>0,content:<><div id="solicitudes"><Sec title={'Solicitudes pendientes: '+(openLeads?.count??'sin verificar')}>
   {!leads&&<p>No se pudieron cargar las solicitudes.</p>}
   {leads?.length===0&&<p>Todavía no hay solicitudes de la página /tarjeta-digital.</p>}
   {((leads??[]) as {id:string;name:string;business:string;phone:string;email:string|null;plan:string|null;source:string|null;handled:boolean;created_at:string}[]).map(x=><article key={x.id} className="panel form">
    <div><strong>{x.business}</strong><p className="sub">{[x.name,x.email,x.plan&&'Plan '+x.plan,x.source&&'Origen · '+x.source,new Date(x.created_at).toLocaleDateString('es-PR',{timeZone:'America/Puerto_Rico'})].filter(Boolean).join(' · ')}</p></div>
    <a href={'https://wa.me/'+x.phone.slice(1)}>WhatsApp {x.phone}</a>
    <form action={setLeadHandled}><input type="hidden" name="id" value={x.id}/><input type="hidden" name="handled" value={x.handled?'no':'yes'}/><button className="cta" type="submit">{x.handled?'Marcar por atender':'Marcar atendida'}</button></form>
   </article>)}
  </Sec></div>
</>},
   {key:'codigos',label:'Códigos',icon:'tag',hint:'Promociones',content:<><div id="codigos"><Sec title="Códigos promocionales">
   <p>Los códigos de esta sección son de canje automático. GRATIS2027 se aprueba por negocio; usa la sección de activación manual. Cada negocio lo usa una vez y recibe su tiempo gratis desde ese día. Al terminar, Connect se apaga para ese negocio y se le avisa que escoja un plan; si lo activas a mano después, se queda activo. Apagar el código no afecta a los que ya lo usaron.</p>
   {promoRes?.error ? <form action={activatePromoSchema} className="form panel"><p>Las tablas de códigos todavía no existen. Se crean solas con el primer uso en picheapp.com, o ahora con este botón (incluye GRATIS2027).</p><button type="submit" className="cta">Crear tablas de códigos</button></form> : <>
    {promos.filter(p=>p.code!==WHATSAPP_OFFER).map(p=><article key={p.code} className="panel form">
     <div><strong>{p.code}</strong> · {p.active?'Activo':'Apagado'}<p className="sub">{[p.label,p.max_active_cards+(p.max_active_cards===1?' tarjeta':' tarjetas'),(p.free_days===365?'1 año':p.free_days+' días')+' gratis desde que se usa','Usado '+p.uses+(p.max_uses?' de '+p.max_uses:'')+' veces',p.expires_at?'Se puede usar hasta '+prDay(new Date(Date.parse(p.expires_at)-1000).toISOString()):'Se puede usar cuando quieran'].filter(Boolean).join(' · ')}</p></div>
     <form action={setConnectPromoActive}><input type="hidden" name="code" value={p.code}/><input type="hidden" name="active" value={p.active?'no':'yes'}/><button type="submit" className="cta">{p.active?'Apagar código':'Encender código'}</button></form>
    </article>)}
    <form action={saveConnectPromo} className="form panel">
     <p><strong>Crear o cambiar un código</strong></p>
     <label className="field">Código<input name="code" placeholder="GRATIS2027" maxLength={40} required autoCapitalize="characters"/></label>
     <label className="field">Nombre interno<input name="label" maxLength={80} placeholder="Tarjeta digital gratis 2027"/></label>
     <label className="field">Tarjetas activas que da<input name="max_active_cards" type="number" defaultValue={1} min={1} max={1000} required/></label>
     <label className="field">Días gratis desde que lo usan<input name="free_days" type="number" defaultValue={365} min={1} max={3650} required/></label>
     <label className="field">Máximo de usos (vacío = sin límite)<input name="max_uses" type="number" min={1}/></label>
     <label className="field">Último día para usarlo (vacío = cuando quieran)<input name="expires_on" type="date"/></label>
     <label className="field">Estado<select name="active" defaultValue="yes"><option value="yes">Activo</option><option value="no">Apagado</option></select></label>
     <button type="submit" className="cta">Guardar código</button>
    </form>
    {redeemed.length>0&&<><p><strong>Últimos negocios activados con código</strong></p><ul>{redeemed.map(r=><li key={r.code+r.listing_id}><Link href={base+'?listing='+encodeURIComponent(r.listing_id)+'&paso=activar'}>{r.listings?.name??r.listing_id}</Link> · {r.code} · {prDay(r.created_at)} · {r.ended_at?'Año gratis terminado':r.free_until?'Gratis hasta '+prDay(r.free_until):''}</li>)}</ul></>}
   </>}
  </Sec></div>
</>},
   {key:'activar',label:'Activar negocio',icon:'key',hint:'Acceso manual',content:<><div id="membresia-connect"><Sec title="Activación manual por negocio">
   {!selectedListing?.data ? <p>Escoge el negocio en el buscador de arriba para cargar su acceso.</p> :
   <form key={selected} action={configureConnectPilot} className="form panel">
    <input type="hidden" name="listing_id" value={selectedListing.data.id}/>
    <p><strong>{selectedListing.data.name}</strong> · {selectedListing.data.town}</p>
    <p className="sub">{selectedAccount?.data ? 'Cuenta de Connect existente' : 'Este negocio todavía no tiene Connect.'}</p>
    <label className="field">Enlace del negocio<input name="slug" defaultValue={selectedAccount?.data?.public_slug??(suggestedSlug==='c'?'':suggestedSlug)} placeholder="mi-negocio" pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={60} required/></label>
    <label className="field">Tarjetas activas permitidas<input name="max_active_cards" type="number" defaultValue={selectedAccount?.data?.max_active_cards??1} min={1} max={1000} required/></label>
    <label className="field">Acceso<select name="enabled" defaultValue={selectedAccount?.data?.enabled?'yes':'no'}><option value="no">Desactivado</option><option value="yes">Activado</option></select></label>
    <button type="submit" className="cta" disabled={!!selectedAccount?.error || !selectedListing.data.owner_id}>Guardar acceso</button>
    {selectedAccount?.error&&<p role="alert">No se pudo leer el acceso existente. No hagas cambios hasta volver a cargarlo.</p>}
    {!selectedListing.data.owner_id&&<p role="alert">El negocio necesita un dueño asignado antes de activar Connect.</p>}
    <p className="sub">El acceso manual no crea pagos ni cambia el plan del listing.</p>
   </form>}
   {selectedListing?.data?.owner_id&&!selectedAccount?.data&&!selectedAccount?.error&&<form action={approveGratisGroup} className="form panel">
    <h3>GRATIS2027 · Negocios del grupo</h3>
    <p>Otorga 365 días, dos tarjetas y un usuario adicional. No cambia planes existentes ni crea cobros.</p>
    <input type="hidden" name="listing_id" value={selectedListing.data.id}/>
    <label className="field">Enlace del negocio<input name="slug" defaultValue={suggestedSlug==='c'?'':suggestedSlug} pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={60} required/></label>
    <label><input type="checkbox" name="group_verified" value="yes" required/> Confirmé que el negocio pertenece al grupo de WhatsApp.</label>
    <button type="submit" className="cta">Aprobar y activar GRATIS2027</button>
   </form>}
  </Sec>
  </div>
</>},
   {key:'marca',label:'Marca propia',icon:'sparkles',hint:'Logo y color',content:<><Sec title="Marca propia">
   {!selectedListing?.data || !selectedAccount?.data ? <p>Selecciona un negocio que ya tenga Connect para administrar su marca.</p> :
   <form key={selected} action={setConnectBrandAccess} className="form panel">
    <input type="hidden" name="listing_id" value={selectedListing.data.id}/>
    <p><strong>{selectedListing.data.name}</strong></p>
    <label className="field">Marca propia<select name="allowed" defaultValue="yes"><option value="yes">Activada</option><option value="no">Desactivada</option></select></label>
    <button type="submit" className="cta">Guardar marca propia</button>
    <p className="sub">Actívala a los negocios que pagan Connect. Su logo y color salen en las tarjetas y en Apple Wallet. Si la quitas, su diseño se guarda por si vuelven.</p>
   </form>}
  </Sec>
</>},
   {key:'catalogo',label:'Catálogo',icon:'calculator',hint:'Planes y precios',content:<><div id="catalogo"><Sec title="Catálogo de suscripciones" last>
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
  </Sec></div>
</>},
  ]}/>
  </div>
 </SubShell>;
}
