import SmartList from '@/components/panel/SmartList';
import Link from 'next/link';
import SubShell from '@/components/panel/SubShell';
import { Empty, Kpis, Notice, Sec } from '@/components/Dash';
import { ListingRow } from '@/components/ListingCard';
import { db, requireSession, fdate } from '@/lib/auth';
import { fromRow, LISTING_COLUMNS } from '@/lib/db';
import { deleteCollection, removeCollectionItem, deleteVisit } from '@/app/actions/community';

export const dynamic = 'force-dynamic';
export const metadata = {title:'Mis colecciones y visitas — Pichea'};
export default async function Colecciones({searchParams}:{searchParams:Promise<{comunidad?:string}>}) {
  const {comunidad} = await searchParams;
  const se = await requireSession('/perfil/colecciones'), c = db();
  const [collections, visits, turns] = c ? await Promise.all([
    c.from('place_collections').select('id,name').eq('user_id',se.user.id).order('created_at',{ascending:false}).limit(50),
    c.from('place_visits').select('listing_id,visit_date').eq('user_id',se.user.id).order('visit_date',{ascending:false}).limit(60),
    c.from('waitlist_entries').select('id,listing_id,state,guests').eq('user_id',se.user.id).in('state',['waiting','ready']).order('created_at',{ascending:false}).limit(50),
  ]) : [null,null,null];
  const ids = (collections?.data || []).map(x=>x.id);
  const items = c && ids.length ? await c.from('place_collection_items').select('collection_id,listing_id').in('collection_id',ids).order('created_at',{ascending:false}).limit(500) : null;
  const listingIds = Array.from(new Set([...(items?.data || []).map(x=>x.listing_id),...(visits?.data || []).map(x=>x.listing_id),...(turns?.data || []).map(x=>x.listing_id)]));
  const listings = c && listingIds.length ? await c.from('listings').select(LISTING_COLUMNS).in('id',listingIds).eq('status','approved') : null;
  const rows = ((listings?.data as unknown as Parameters<typeof fromRow>[0][])||[]).map(fromRow);
  const byId = new Map(rows.map(l=>[l.id,l]));
  const unavailable = !c || collections?.error || visits?.error || turns?.error || items?.error || listings?.error;
  return <SubShell base="/perfil" tab="colecciones" subtitle="Tus colecciones privadas, tus visitas y tus turnos">
    {comunidad && <Notice kind={comunidad==='actualizado'?'ok':'err'}>{comunidad==='actualizado'?'Cambios guardados.':'No pudimos completar la acción. Intenta nuevamente.'}</Notice>}
    {!unavailable && <Sec><Kpis items={[{label:'Colecciones',value:ids.length},{label:'Lugares guardados',value:items?.data?.length||0},{label:'Visitas',value:visits?.data?.length||0},{label:'Turnos activos',value:turns?.data?.length||0}]}/></Sec>}
    {unavailable ? <Sec last><Empty>Mis lugares no está disponible por el momento.</Empty></Sec> : <>
      <Sec title="Colecciones">
        <p className="sub">Tus colecciones son privadas. Guarda un negocio desde su perfil para crear una nueva o añadirlo a una existente.</p>
        {!ids.length && <Empty cta={{href:'/explorar',label:'Explorar negocios'}}>Todavía no tienes colecciones.</Empty>}
        <SmartList className="zp-cards" per={10}>
          {(collections?.data||[]).map(col=><section className="panel" key={col.id}>
            <div className="row between"><h3>{col.name}</h3><form action={deleteCollection}><input type="hidden" name="collection_id" value={col.id}/><button className="btn-s ghost" type="submit">Eliminar colección</button></form></div>
            {(items?.data||[]).filter(x=>x.collection_id===col.id).length===0 && <p>No has guardado lugares aquí.</p>}
            {(items?.data||[]).filter(x=>x.collection_id===col.id).map(item=><div key={item.listing_id} className="drow">
              {byId.get(item.listing_id) ? <ListingRow l={byId.get(item.listing_id)!}/> : <span>Lugar no disponible</span>}
              <form action={removeCollectionItem}><input type="hidden" name="collection_id" value={col.id}/><input type="hidden" name="listing_id" value={item.listing_id}/><button className="btn-s ghost" type="submit">Quitar</button></form>
            </div>)}
          </section>)}
        </SmartList>
      </Sec>
      <div id="visitas"><Sec title="Historial de visitas">
        <p className="sub">Solo tú puedes ver esta lista. Las visitas son registros personales, no verificaciones.</p>
        {!visits?.data?.length && <Empty>No has registrado visitas todavía.</Empty>}
        <SmartList className="dlist">{(visits?.data||[]).map(v=><div key={v.listing_id+v.visit_date} className="drow">
          <div><Link href={'/negocio/'+encodeURIComponent(v.listing_id)}><b>{byId.get(v.listing_id)?.name||'Lugar no disponible'}</b></Link><p className="sub">{fdate(v.visit_date)}</p></div>
          <form action={deleteVisit}><input type="hidden" name="listing_id" value={v.listing_id}/><input type="hidden" name="visit_date" value={v.visit_date}/><button className="btn-s ghost" type="submit">Eliminar</button></form>
        </div>)}</SmartList>
      </Sec></div>
      <Sec title="Mis turnos" last>
        {!turns?.data?.length && <Empty>No tienes turnos activos.</Empty>}
        {(turns?.data||[]).map(q=><Link className="drow" key={q.id} href={'/negocio/'+encodeURIComponent(q.listing_id)+'#espera'}><b>{byId.get(q.listing_id)?.name||'Negocio'}</b><span className="sub">{q.state==='ready'?'Tu turno está listo':'En espera'} · {q.guests} personas</span></Link>)}
      </Sec>
    </>}
  </SubShell>;
}
