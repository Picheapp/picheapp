import { notFound } from 'next/navigation';
import Link from 'next/link';
import { DashHero, Notice, Sec } from '@/components/Dash';
import { db, fdate, requireSys } from '@/lib/auth';
import { connectEnabled, validCardId } from '@/lib/connect-server';
import { activePlan } from '@/lib/plans';
import { saveConnectCardAsAdmin } from '@/app/actions/connect-admin';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Tarjetas digitales · Super Admin' };
const path='/sistema/connect/tarjetas', pageSize=30;
const term=(s:unknown) => typeof s==='string' ? s.replace(/[^\p{L}\p{N} -]+/gu,' ').trim().slice(0,80) : '';
const text=(s:unknown,limit=150) => typeof s==='string' ? s.trim().slice(0,limit) : '';
const url=(o:Record<string,string|number|undefined>)=>{
  const query=new URLSearchParams();
  for(const [key,val] of Object.entries(o)) if(val) query.set(key,String(val));
  return path+(query.size?'?'+query.toString():'');
};
const plans={free:'Gratis',pro:'Pro',premium:'Premium'};

export default async function AdminConnectCards({searchParams}:{searchParams:Promise<{
  q?:string; negocio?:string; listing?:string; editar?:string; nueva?:string; p?:string; estado?:string; ok?:string; error?:string;
}>}) {
  if (!connectEnabled()) notFound();
  const s=await requireSys(), c=db(), sp=await searchParams;
  const rawListing=text(sp.listing,120), q=term(sp.q), company=term(sp.negocio), id=text(sp.editar,36);
  const estado=sp.estado==='publica'||sp.estado==='borrador'?sp.estado:'';
  const page=Math.min(10000,Math.max(1,Number.parseInt(text(sp.p,7))||1)), first=(page-1)*pageSize;
  if(!c) return <Notice kind="err">No se pudo conectar al catálogo de tarjetas.</Notice>;

  const cards=c.from('connect_cards').select('id,listing_id,name,slug,job_title,is_public,created_at',{count:'exact'})
    .order('created_at',{ascending:false}).order('id',{ascending:false}).range(first,first+pageSize-1);
  if(rawListing) cards.eq('listing_id',rawListing);
  if(estado) cards.eq('is_public',estado==='publica');
  if(q) cards.or('name.ilike.%'+q+'%,slug.ilike.%'+q.replaceAll(' ','-')+'%');
  const [cardRes, businessRes, editRes]=await Promise.all([
    cards,
    company ? c.from('listings').select('id,name,town').ilike('name','%'+company+'%').order('name').limit(30) : null,
    validCardId(id) ? c.from('connect_cards').select('id,listing_id,slug,name,job_title,department,work_email,work_phone,work_whatsapp,is_public').eq('id',id).maybeSingle() : null,
  ]);
  const card=editRes?.data && (!rawListing || editRes.data.listing_id===rawListing) ? editRes.data : null;
  const listingId=card?.listing_id ?? rawListing;
  const [listingRes, accountRes]=await Promise.all([
    listingId ? c.from('listings').select('id,name,town,owner_id,plan,plan_until').eq('id',listingId).maybeSingle() : null,
    listingId ? c.from('connect_accounts').select('listing_id,activated_owner_id,public_slug,enabled,max_active_cards').eq('listing_id',listingId).maybeSingle() : null,
  ]);
  const remainingIds=[...new Set((cardRes.data??[]).map(x=>x.listing_id))];
  const titles=remainingIds.length ? await c.from('listings').select('id,name').in('id',remainingIds) : null;
  const byTitle=new Map((titles?.data??[]).map(x=>[x.id,x.name]));
  const listing=listingRes?.data, account=accountRes?.data;
  const validAccess=!!(listing?.owner_id && account?.enabled && listing.owner_id===account.activated_owner_id);
  const uses=validAccess && listingId ? await c.from('connect_cards').select('id',{count:'exact',head:true}).eq('listing_id',listingId).eq('is_public',true) : null;
  const editing=!!(validAccess && (card || (!id && sp.nueva==='1')));
  const plan=listing ? activePlan(listing.plan,listing.plan_until) : 'free';
  const paging={q,estado,listing:rawListing};
  return <>
    <DashHero title="Tarjetas digitales" subtitle="PICHEA Connect · Super Admin" s={s} active="/sistema" back="/sistema/connect"/>
    {sp.ok&&<Notice>{text(sp.ok)}</Notice>}{sp.error&&<Notice kind="err">{text(sp.error)}</Notice>}
    <Sec title="Buscar negocio">
      <form className="panel form" action={path}>
        <label className="field">Nombre del negocio<input name="negocio" defaultValue={company} maxLength={80} required/></label>
        <button className="btn-s" type="submit">Buscar negocio</button>
      </form>
      {businessRes?.error&&<Notice kind="err">No se pudo buscar negocios.</Notice>}
      {businessRes?.data?.map(x=><div className="panel" key={x.id}>
        <strong>{x.name}</strong><p className="sub">{x.town}</p><Link href={url({listing:x.id})}>Ver tarjetas y membresías</Link>
      </div>)}
      {businessRes?.data?.length===0&&<p>No encontré negocios que coincidan.</p>}
    </Sec>
    {listing&&<Sec title={listing.name}>
      <div className="panel form">
        <p><strong>Connect:</strong> {validAccess ? 'Activo' : account?.enabled ? 'Requiere verificar el dueño' : 'Sin acceso activo'}
          {validAccess && uses?.count!=null ? ' · '+uses.count+' de '+account?.max_active_cards+' tarjetas públicas' : ''}</p>
        <p><strong>Membresía de Pichea:</strong> {plans[plan]}{plan!=='free' && listing.plan_until ? ' · vigente hasta '+fdate(listing.plan_until,{day:'numeric',month:'long',year:'numeric'}) : ''}</p>
        <div className="acts">
          {validAccess&&<Link className="btn-s" href={url({listing:listing.id,nueva:'1'})+'#editor'}>Crear borrador</Link>}
          <Link className="btn-s ghost" href={'/sistema/connect?listing='+encodeURIComponent(listing.id)+'#membresia-connect'}>Acceso y cupos de Connect</Link>
          <Link href="/admin?tab=pagos" className="btn-s ghost">Pagos de Pichea</Link>
          <Link href={path} className="btn-s ghost">Ver todos los negocios</Link>
        </div>
      </div>
    </Sec>}
    {(sp.nueva==='1'||id)&&<div id="editor"><Sec title={card ? 'Editar datos de la tarjeta' : 'Crear tarjeta en borrador'}>
      {!editing ? <p>No se puede abrir ese editor. Comprueba que este negocio tenga Connect activo y que la tarjeta le pertenezca.</p> :
      <form action={saveConnectCardAsAdmin} className="panel form">
        <input type="hidden" name="listing_id" value={listingId}/>
        {card&&<input type="hidden" name="id" value={card.id}/>}
        <p className="sub">Guardas con tu cuenta de administrador. Las nuevas tarjetas son privadas; editar no cambia el enlace, visibilidad, fotos, botones ni estilo de una tarjeta existente.</p>
        <label className="field">Nombre de la tarjeta<input name="name" maxLength={100} defaultValue={card?.name} required/></label>
        {card?<input type="hidden" name="slug" value={card.slug}/>:
          <label className="field">Última parte del enlace<input name="slug" maxLength={60} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="nombre-apellido" required/></label>}
        <label className="field">Puesto<input name="job_title" maxLength={100} defaultValue={card?.job_title??''}/></label>
        <label className="field">Departamento<input name="department" maxLength={100} defaultValue={card?.department??''}/></label>
        <label className="field">Correo del trabajo<input name="work_email" type="email" maxLength={254} defaultValue={card?.work_email??''}/></label>
        <label className="field">Teléfono del trabajo<input name="work_phone" type="tel" maxLength={40} defaultValue={card?.work_phone??''}/></label>
        <label className="field">WhatsApp del trabajo<input name="work_whatsapp" type="tel" maxLength={40} defaultValue={card?.work_whatsapp??''}/></label>
        <label><input type="checkbox" name="confirmed" value="yes" required/> Confirmo que el negocio autorizó estos datos.</label>
        <button type="submit" className="btn-s">{card?'Guardar cambios':'Guardar borrador privado'}</button>
      </form>}
    </Sec></div>}
    <Sec title={listing ? 'Tarjetas del negocio' : 'Todas las tarjetas'} last>
      <form className="panel form" action={path}>
        {rawListing&&<input type="hidden" name="listing" value={rawListing}/>}
        <label className="field">Nombre o enlace de la tarjeta<input name="q" defaultValue={q} maxLength={80}/></label>
        <label className="field">Estado de la tarjeta<select name="estado" defaultValue={estado}><option value="">Todas</option><option value="publica">Marcada pública</option><option value="borrador">Borrador</option></select></label>
        <button className="btn-s" type="submit">Buscar tarjetas</button>
      </form>
      {cardRes.error?<p role="alert">No se pudo cargar el listado de tarjetas.</p>:<>
        <p className="sub">{cardRes.count??0} tarjetas · Página {page}</p>
        {(cardRes.data??[]).map(x=><article className="panel" key={x.id}>
          <strong>{x.name}</strong>
          <p className="sub">{[byTitle.get(x.listing_id)??x.listing_id,x.job_title,x.is_public?'Marcada pública':'Borrador'].filter(Boolean).join(' · ')}</p>
          <Link className="btn-s ghost" href={url({listing:x.listing_id,editar:x.id})+'#editor'}>Abrir editor</Link>
        </article>)}
        <nav aria-label="Páginas de tarjetas" className="acts">
          {page>1&&<Link href={url({...paging,p:page-1})}>Anterior</Link>}
          {(cardRes.count??0)>first+pageSize&&<Link href={url({...paging,p:page+1})}>Siguiente</Link>}
        </nav>
      </>}
    </Sec>
  </>;
}
