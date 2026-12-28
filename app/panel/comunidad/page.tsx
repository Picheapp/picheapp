import SmartList from '@/components/panel/SmartList';
import { commentSpamMessage } from '@/lib/public-comment-spam';
import Link from 'next/link';
import { db, requireSession, ftime } from '@/lib/auth';
import { myListings } from '@/lib/panel';
import { Empty, Sec, Kpis } from '@/components/Dash';
import PanelShell from '../PanelShell';
import { answerQuestion, manageWaitlist, setWaitlist } from '@/app/actions/community';
import { WAITLIST_LABELS, type WaitlistState } from '@/lib/community-rules';

export const dynamic = 'force-dynamic';
export const metadata = {title:'Comunidad y lista de espera — Pichea'};
export default async function PanelCommunity({searchParams}:{searchParams:Promise<{comunidad?:string}>}) {
  const {comunidad} = await searchParams;
  const se = await requireSession('/panel/comunidad'), c = db(), listings = await myListings(se);
  const ids = listings.map(l=>l.id);
  const [questions, settings, entries] = c && ids.length ? await Promise.all([
    c.from('community_questions').select('id,listing_id,question,answer,state,created_at').in('listing_id',ids).neq('state','hidden').order('created_at',{ascending:false}).limit(150),
    c.from('waitlist_settings').select('listing_id,enabled').in('listing_id',ids),
    c.from('waitlist_entries').select('id,listing_id,display_name,guests,state,created_at').in('listing_id',ids).in('state',['waiting','ready']).order('created_at',{ascending:true}).limit(200),
  ]) : [null,null,null];
  const unavailable = !c || questions?.error || settings?.error || entries?.error;
  const name = (id:string)=>listings.find(l=>l.id===id)?.name||'Negocio';
  const pending=(questions?.data||[]).filter(q=>q.state==='pending');
  const waiting=(entries?.data||[]).filter(e=>e.state==='waiting');
  const ready=(entries?.data||[]).filter(e=>e.state==='ready');
  return <PanelShell se={se} tab="comunidad" subtitle="Preguntas de tus clientes y lista de espera"
    ok={comunidad==='actualizado'?'Cambios guardados.':null}
    error={comunidad && comunidad!=='actualizado'?(commentSpamMessage(comunidad) ?? 'No pudimos completar el cambio. Revisa los datos.'):null}
    empty={!ids.length}>
    {unavailable ? <Sec last><Empty>El módulo aún no está disponible. Intenta de nuevo más tarde.</Empty></Sec> : <>
      <Sec title="Actividad">
        <Kpis items={[{label:'Preguntas pendientes',value:pending.length},{label:'En espera',value:waiting.length},{label:'Turnos listos',value:ready.length}]}/>
      </Sec>
      <Sec title="Lista de espera">
        <p className="sub">Activa la lista cuando puedas atender clientes sin reserva. Pausar nuevas entradas no cancela turnos existentes.</p>
        <div className="list">{listings.map(l=>{const enabled=Boolean(settings?.data?.find(s=>s.listing_id===l.id)?.enabled);return <div key={l.id} className="drow">
          <div><b>{l.name}</b><span className="sub">{enabled?'Recibiendo clientes':'Pausada'}</span></div>
          <form action={setWaitlist}><input type="hidden" name="listing_id" value={l.id}/><input type="hidden" name="enabled" value={String(!enabled)}/><button type="submit" className="btn-s ghost">{enabled?'Pausar':'Activar'}</button></form>
        </div>})}</div>
        {!entries?.data?.length && <Empty>No hay clientes en espera.</Empty>}
        <SmartList className="zp-cards">{(entries?.data||[]).map((e)=><article className="panel" key={e.id}>
          <div className="row between"><b>{e.display_name}</b><span className="ops-pill">{WAITLIST_LABELS[e.state as WaitlistState]}</span></div>
          <p>{name(e.listing_id)} · {e.guests} persona{e.guests===1?'':'s'} · {ftime(e.created_at)}</p>
          <div className="row gap-8" style={{flexWrap:'wrap'}}>{(e.state==='waiting'?[['ready','Avisar turno'],['seated','Atendido'],['cancelled','Cancelar']]:[['seated','Atendido'],['cancelled','Cancelar']]).map(([status,label])=><form key={status} action={manageWaitlist}><input type="hidden" name="id" value={e.id}/><input type="hidden" name="state" value={status}/><button type="submit" className={status==='ready'?'btn-s':'btn-s ghost'}>{label}</button></form>)}</div>
        </article>)}</SmartList>
      </Sec>
      <Sec title="Preguntas y respuestas" last>
        <p className="sub">Solo las preguntas respondidas serán visibles en el perfil público. Oculta las que contengan información personal o contenido inapropiado.</p>
        {!questions?.data?.length && <Empty>No tienes preguntas todavía.</Empty>}
        <SmartList className="zp-cards">{(questions?.data||[]).map(q=><article key={q.id} className="panel">
          <div className="row between"><Link href={'/negocio/'+encodeURIComponent(q.listing_id)+'#preguntas'} className="sub">{name(q.listing_id)}</Link><span className="ops-pill">{q.state==='pending'?'Pendiente':'Publicada'}</span></div>
          <b>{q.question}</b>
          <form action={answerQuestion} className="form"><input type="hidden" name="id" value={q.id}/><div className="field"><label htmlFor={'answer-'+q.id}>Respuesta del negocio</label><textarea id={'answer-'+q.id} name="answer" rows={3} maxLength={1000} required defaultValue={q.answer||''}/></div><button type="submit" className="cta">{q.state==='pending'?'Responder y publicar':'Actualizar respuesta'}</button></form>
          <form action={answerQuestion}><input type="hidden" name="id" value={q.id}/><input type="hidden" name="operation" value="hide"/><button className="btn-s ghost" type="submit">Ocultar pregunta</button></form>
        </article>)}</SmartList>
      </Sec>
    </>}
  </PanelShell>;
}
