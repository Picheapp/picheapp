import CardCRM from '@/components/CardCRM';
import Link from 'next/link';
import {db,requireSession,fdate} from '@/lib/auth';
import {myListings} from '@/lib/panel';
import {Sec,Kpis,Empty} from '@/components/Dash';
import PanelShell from '../PanelShell';
import {BusinessPicker,OperationNotice,OpsCard,Hidden} from '@/components/Operations';
import {CRM_STAGES} from '@/lib/operations';
import {prDate} from '@/lib/community-rules';
import {saveCRM} from '@/app/actions/operations';
export const dynamic='force-dynamic';
export const metadata={title:'CRM de clientes — Pichea'};
export default async function Clients({searchParams}:{searchParams:Promise<{negocio?:string;resultado?:string;etapa?:string}>}){
 const q=await searchParams,s=await requireSession('/panel/clientes'),c=db(),listings=await myListings(s),id=listings.find(l=>l.id===q.negocio)?.id||listings[0]?.id||'';
 const [b,w,m,crm,consent]=c&&id?await Promise.all([
 c.from('bookings').select('user_id,date,status,checked_in').eq('listing_id',id).order('date',{ascending:false}).limit(1000),
 c.from('waitlist_entries').select('user_id,created_at,display_name').eq('listing_id',id).order('created_at',{ascending:false}).limit(500),
 c.from('conversations').select('id,customer_id,last_at,owner_id').eq('ref',id).eq('kind','listing').order('last_at',{ascending:false}).limit(500),
 c.from('crm_contacts').select('*').eq('listing_id',id).limit(1000),
 c.from('crm_consents').select('user_id,phone').eq('listing_id',id).limit(1000)
 ]):[null,null,null,null,null];
 const ids=[...new Set([...(b?.data||[]).map(r=>r.user_id),...(w?.data||[]).map(r=>r.user_id),...(m?.data||[]).map(r=>r.customer_id)].filter(Boolean))].slice(0,300);
 const profiles=c&&ids.length?await c.from('profiles').select('id,full_name').in('id',ids):null;
 const contacts=ids.map(user=>{const bookings=(b?.data||[]).filter(x=>x.user_id===user),meta=crm?.data?.find(x=>x.user_id===user),wa=consent?.data?.find(x=>x.user_id===user),chat=m?.data?.find(x=>x.customer_id===user&&x.owner_id===s.user.id);return {user,name:profiles?.data?.find(x=>x.id===user)?.full_name||w?.data?.find(x=>x.user_id===user)?.display_name||'Cliente',bookings,meta,wa,chat,stage:meta?.stage||'new'};});
 const due=contacts.filter(r=>r.meta?.follow_up&&r.meta.follow_up<=prDate()&&r.stage!=='closed');
 return <PanelShell se={s} tab="clientes" subtitle="Gestiona relaciones y seguimientos" empty={!id}><OperationNotice result={q.resultado}/><BusinessPicker listings={listings} id={id} base="/panel/clientes"/>{id&&<CardCRM s={s} id={id}/>}{!c||[b,w,m,crm,consent,profiles].some(x=>x?.error)?<Empty>CRM no disponible.</Empty>:<><Sec><Kpis items={[{label:'Clientes recientes',value:contacts.length},{label:'Seguimientos pendientes',value:due.length},{label:'Clientes recurrentes',value:contacts.filter(x=>x.stage==='returning').length},{label:'WhatsApp autorizado',value:contacts.filter(x=>x.wa).length}]}/><p className="sub">Hasta 300 clientes recientes de reservas, turnos y conversaciones. El contacto por WhatsApp requiere autorización explícita del cliente. <Link href="/perfil/contacto">Preferencias de contacto</Link>.</p></Sec><Sec title="Clientes"><div className="ops-legend"><Link className="btn-s ghost" href={'?negocio='+encodeURIComponent(id)}>Todos</Link>{Object.entries(CRM_STAGES).map(([k,v])=><Link className="btn-s ghost" key={k} href={'?negocio='+encodeURIComponent(id)+'&etapa='+k}>{v}</Link>)}</div>{!contacts.length&&<Empty>Los clientes aparecerán cuando interactúen con tu negocio.</Empty>}<div className="ops-grid">{contacts.filter(x=>!q.etapa||x.stage===q.etapa).map(x=><OpsCard key={x.user}><div className="row between"><h3>{x.name}</h3><span className="ops-pill">{CRM_STAGES[x.stage as keyof typeof CRM_STAGES]}</span></div><p className="sub">{x.bookings.length} reservas · {x.bookings.filter(b=>b.checked_in&&b.status==='confirmed').length} visitas verificadas {x.bookings[0]?'· Última reserva '+fdate(x.bookings[0].date):''}</p><form className="form" action={saveCRM}><Hidden name="listing_id" value={id}/><Hidden name="user_id" value={x.user}/><label>Etapa<select name="stage" defaultValue={x.stage}>{Object.entries(CRM_STAGES).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>Próximo seguimiento<input type="date" name="follow_up" defaultValue={x.meta?.follow_up||''}/></label><label>Notas internas<textarea name="notes" rows={3} maxLength={1500} defaultValue={x.meta?.notes||''} placeholder="Preferencias y seguimiento de servicio"/></label><button className="cta">Guardar cliente</button></form><div className="row gap-8" style={{flexWrap:'wrap'}}>{x.chat&&<Link className="btn-s ghost" href={'/mensajes/'+x.chat.id}>Conversación</Link>}{x.wa&&<a className="btn-s ghost" target="_blank" rel="noopener noreferrer" href={'https://wa.me/'+x.wa.phone.replace('+','')+'?text='+encodeURIComponent('Hola, te escribimos de '+(listings.find(l=>l.id===id)?.name||'nuestro negocio')+' para dar seguimiento a tu visita o solicitud. ¿Cómo podemos ayudarte?')}>Abrir WhatsApp</a>}</div></OpsCard>)}</div></Sec></>}</PanelShell>;
}
