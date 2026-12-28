import CsvButton from '@/components/panel/CsvButton';
import CrmBoard from '@/components/panel/CrmBoard';
import SmartList from '@/components/panel/SmartList';
import Link from 'next/link';
import {db,requireSession,fdate,money} from '@/lib/auth';
import {myListings} from '@/lib/panel';
import {Sec,Kpis,Empty} from '@/components/Dash';
import PanelShell from '../PanelShell';
import {BusinessPicker,OperationNotice,Hidden} from '@/components/Operations';
import {CRM_STAGES} from '@/lib/operations';
import {prDate} from '@/lib/community-rules';
import {saveCRM} from '@/app/actions/operations';
export const dynamic='force-dynamic';
export const metadata={title:'CRM de clientes — Pichea'};
export default async function Clients({searchParams}:{searchParams:Promise<{negocio?:string;resultado?:string;etapa?:string;vista?:string;cliente?:string}>}){
 const q=await searchParams,s=await requireSession('/panel/clientes'),c=db(),listings=await myListings(s),id=listings.find(l=>l.id===q.negocio)?.id||listings[0]?.id||'';
 const [b,w,m,crm,consent,ord]=c&&id?await Promise.all([
 c.from('bookings').select('user_id,date,status,checked_in,amount').eq('listing_id',id).order('date',{ascending:false}).limit(1000),
 c.from('waitlist_entries').select('user_id,created_at,display_name').eq('listing_id',id).order('created_at',{ascending:false}).limit(500),
 c.from('conversations').select('id,customer_id,last_at,owner_id').eq('ref',id).eq('kind','listing').order('last_at',{ascending:false}).limit(500),
 c.from('crm_contacts').select('*').eq('listing_id',id).limit(1000),
 c.from('crm_consents').select('user_id,phone').eq('listing_id',id).limit(1000),
 c.from('orders').select('buyer_id,total').eq('listing_id',id).in('status',['confirmed','ready','delivered']).order('created_at',{ascending:false}).limit(1000)
 ]):[null,null,null,null,null,null];
 const ids=[...new Set([...(b?.data||[]).map(r=>r.user_id),...(w?.data||[]).map(r=>r.user_id),...(m?.data||[]).map(r=>r.customer_id)].filter(Boolean))].slice(0,300);
 const profiles=c&&ids.length?await c.from('profiles').select('id,full_name').in('id',ids):null;
 const contacts=ids.map(user=>{const bookings=(b?.data||[]).filter(x=>x.user_id===user),meta=crm?.data?.find(x=>x.user_id===user),wa=consent?.data?.find(x=>x.user_id===user),chat=m?.data?.find(x=>x.customer_id===user&&x.owner_id===s.user.id);const orders=(ord?.data||[]).filter(x=>x.buyer_id===user),value=bookings.filter(x=>x.status==='confirmed').reduce((n,x)=>n+Number(x.amount||0),0)+orders.reduce((n,x)=>n+Number(x.total||0),0);return {user,value,orders:orders.length,name:profiles?.data?.find(x=>x.id===user)?.full_name||w?.data?.find(x=>x.user_id===user)?.display_name||'Cliente',bookings,meta,wa,chat,stage:meta?.stage||'new'};});
 const today=prDate(),shop=listings.find(l=>l.id===id)?.name||'nuestro negocio';
 const late=(r:typeof contacts[number])=>Boolean(r.meta?.follow_up&&r.meta.follow_up<=today&&r.stage!=='closed');
 const due=contacts.filter(late);
 const board=q.vista==='tablero',open=contacts.find(x=>x.user===q.cliente)?.user;
 const stages=Object.entries(CRM_STAGES) as [keyof typeof CRM_STAGES,string][];
 // Primero el cliente que se abrió, luego los que tocan hoy y después los más recientes.
 const rows=contacts.filter(x=>!q.etapa||x.stage===q.etapa).sort((a,b)=>Number(b.user===open)-Number(a.user===open)||Number(late(b))-Number(late(a)));
 const link=(extra:Record<string,string>)=>'?'+new URLSearchParams({negocio:id,...extra}).toString();
 const day=(d:string)=>fdate(d,{day:'numeric',month:'short'});
 return <PanelShell se={s} tab="clientes" subtitle="Quiénes son tus clientes, en qué etapa van y a quién toca llamar" empty={!id}><OperationNotice result={q.resultado}/>{listings.length>1&&<BusinessPicker listings={listings} id={id} base="/panel/clientes"/>}{!c||[b,w,m,crm,consent,ord,profiles].some(x=>x?.error)?<Empty>CRM no disponible.</Empty>:<>
  <Sec><Kpis items={[{label:'Clientes recientes',value:contacts.length},{label:'Seguimientos para hoy',value:due.length,color:due.length?'#F52235':undefined},{label:'Clientes recurrentes',value:contacts.filter(x=>x.stage==='returning').length},{label:'Valor de tus clientes',value:money(contacts.reduce((n,x)=>n+x.value,0)),hint:'Reservas confirmadas y pedidos'}]}/></Sec>
  <div className="zp-tools"><nav className="zp-seg" aria-label="Vista"><Link href={link({})} scroll={false} aria-current={board?undefined:'page'}>Lista</Link><Link href={link({vista:'tablero'})} scroll={false} aria-current={board?'page':undefined}>Tablero por etapa</Link></nav>{contacts.length>0&&<CsvButton name={'clientes-'+today+'.csv'} rows={[['Cliente','Etapa','Reservas','Pedidos','Última reserva','Valor','Próximo seguimiento','WhatsApp autorizado','Notas'],...contacts.map(x=>[x.name,CRM_STAGES[x.stage as keyof typeof CRM_STAGES],x.bookings.length,x.orders,x.bookings[0]?.date||'',x.value,x.meta?.follow_up||'',x.wa?.phone.replace('+','')||'',x.meta?.notes||''])]}/>}</div>
  {!contacts.length?<Empty>Los clientes aparecerán cuando interactúen con tu negocio.</Empty>:board?<CrmBoard key={id} listing={id} today={today} stages={stages} cards={contacts.map(x=>({id:x.user,name:x.name,stage:x.stage,value:x.value,follow:x.meta?.follow_up||null,text:x.meta?.notes||'',href:link({cliente:x.user})+'#cliente',
   badge:late(x)?'Toca seguimiento':x.meta?.follow_up&&x.stage!=='closed'?'Llamar '+day(x.meta.follow_up):undefined,tone:late(x)?'warn' as const:'ok' as const,
   detail:x.bookings.length+(x.bookings.length===1?' reserva':' reservas')+(x.orders?' · '+x.orders+(x.orders===1?' pedido':' pedidos'):'')+(x.bookings[0]?' · '+day(x.bookings[0].date):''),
   links:[...(x.wa?[{label:'WhatsApp',href:'https://wa.me/'+x.wa.phone.replace('+','')+'?text='+encodeURIComponent('Hola, te escribimos de '+shop+' para dar seguimiento a tu visita o solicitud. ¿Cómo podemos ayudarte?'),external:true}]:[]),...(x.chat?[{label:'Mensaje',href:'/mensajes/'+x.chat.id}]:[])]}))}/>
  :<Sec title={q.etapa?'Clientes · '+(CRM_STAGES[q.etapa as keyof typeof CRM_STAGES]||''):'Clientes'} right={q.etapa?<Link href={link({})}>Ver todos</Link>:undefined}><SmartList className="zp-people" placeholder="Buscar cliente por nombre o nota">{rows.map(x=>{const visits=x.bookings.filter(b=>b.checked_in&&b.status==='confirmed').length;return <details key={x.user} id={x.user===open?'cliente':undefined} open={x.user===open}>
   <summary><span className="zp-avatar" aria-hidden="true">{x.name.trim().slice(0,1).toUpperCase()}</span><span className="zp-who"><b>{x.name}</b><small>{x.bookings.length} {x.bookings.length===1?'reserva':'reservas'} · {visits} {visits===1?'visita verificada':'visitas verificadas'}{x.bookings[0]?' · última '+day(x.bookings[0].date):''}{x.value?' · '+money(x.value):''}</small>{x.meta?.notes&&<small className="zp-note">{x.meta.notes}</small>}</span><span className="zp-next">{late(x)?<span className="zp-late">Toca seguimiento</span>:x.meta?.follow_up&&x.stage!=='closed'?<small>Seguimiento {day(x.meta.follow_up)}</small>:null}</span><span className="zp-stage" data-stage={x.stage} data-state>{CRM_STAGES[x.stage as keyof typeof CRM_STAGES]}</span></summary>
   <div className="zp-person"><div className="acts">{x.chat&&<Link className="btn-s ghost" href={'/mensajes/'+x.chat.id}>Conversación</Link>}{x.wa?<a className="btn-s green" target="_blank" rel="noopener noreferrer" href={'https://wa.me/'+x.wa.phone.replace('+','')+'?text='+encodeURIComponent('Hola, te escribimos de '+shop+' para dar seguimiento a tu visita o solicitud. ¿Cómo podemos ayudarte?')}>Abrir WhatsApp</a>:<small className="sub">Sin permiso de WhatsApp todavía.</small>}</div>
   <form className="form" action={saveCRM}><Hidden name="listing_id" value={id}/><Hidden name="user_id" value={x.user}/><div className="ops-fields"><label>Etapa<select name="stage" defaultValue={x.stage}>{stages.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>Próximo seguimiento<input type="date" name="follow_up" defaultValue={x.meta?.follow_up||''}/></label></div><label>Notas internas<textarea name="notes" rows={3} maxLength={1500} defaultValue={x.meta?.notes||''} placeholder="Preferencias y seguimiento de servicio"/></label><button className="cta">Guardar cliente</button></form></div>
  </details>})}</SmartList></Sec>}
  <p className="sub zp-foot">Hasta 300 clientes recientes de reservas, turnos y conversaciones. El contacto por WhatsApp requiere autorización explícita del cliente. <Link href="/perfil/contacto">Preferencias de contacto</Link>.</p>
 </>}</PanelShell>;
}
