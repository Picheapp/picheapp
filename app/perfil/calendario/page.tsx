import Link from 'next/link';
import {db,requireSession} from '@/lib/auth';
import {prDate} from '@/lib/community-rules';
import {monthDates} from '@/lib/discovery';
import {addActivity,removeActivity} from '@/app/actions/discovery';
import {DiscoveryPage,Section,Field,Submit,NoItems,ResultNotice} from '@/components/Discovery';
import {T,LocalDate,Tx} from '@/components/I18n';
import {Chip} from '@/components/Dash';
export const dynamic='force-dynamic';
type Item={id:string;day:string;title:string;type:'manual'|'trip'|'booking'|'ticket';time?:string|null;notes?:string;href?:string;status?:string};
const labels={manual:['Actividad','Activity'],trip:['Viaje','Trip'],booking:['Reserva','Booking'],ticket:['Evento','Event']};
export default async function Calendar({searchParams}:{searchParams:Promise<{month?:string;resultado?:string}>}){
 const sp=await searchParams,s=await requireSession('/perfil/calendario'),c=db(),today=prDate();
 const month=sp.month&&monthDates(sp.month).length?sp.month:today.slice(0,7),start=month+'-01',d=new Date(start+'T12:00:00Z');
 const offset=(n:number)=>{const x=new Date(d);x.setUTCMonth(x.getUTCMonth()+n);return x.toISOString().slice(0,7)};
 const end=offset(1)+'-01',items:Item[]=[];let failed=!c;
 if(c){
 const [a,b,t,p]=await Promise.all([
 c.from('personal_activities').select('id,title,day,at_time,notes').eq('user_id',s.user.id).gte('day',start).lt('day',end),
 c.from('bookings').select('id,date,time,code,status,listings(name)').eq('user_id',s.user.id).gte('date',start).lt('date',end).neq('status','cancelled'),
 c.from('tickets').select('id,code,status,events!inner(id,title,starts_at)').eq('user_id',s.user.id).neq('status','cancelled').gte('events.starts_at',start+'T00:00:00-04:00').lt('events.starts_at',end+'T00:00:00-04:00'),
 c.from('trip_plans').select('id,title,day').eq('user_id',s.user.id).gte('day',start).lt('day',end)
 ]);
 failed=!!(a.error||b.error||t.error||p.error);
 for(const x of (a.data||[]))items.push({id:x.id,title:x.title,day:x.day,time:x.at_time,notes:x.notes,type:'manual'});
 for(const x of ((b.data||[]) as unknown as {id:string;date:string;time:string|null;status:string;code:string|null;listings:{name:string}|null}[]))items.push({id:x.id,title:x.listings?.name||x.id,day:x.date,time:x.time,status:x.status,type:'booking',href:x.code?'/reserva/'+encodeURIComponent(x.code):'/perfil?tab=reservas'});
 for(const x of ((t.data||[]) as unknown as {id:string;code:string|null;status:string;events:{id:string;title:string;starts_at:string}}[]))if(x.events?.starts_at)items.push({id:x.id,title:x.events.title,day:prDate(new Date(x.events.starts_at)),time:new Intl.DateTimeFormat('en-PR',{timeZone:'America/Puerto_Rico',hour:'numeric',minute:'2-digit'}).format(new Date(x.events.starts_at)),status:x.status,type:'ticket',href:x.code?'/boleto/'+encodeURIComponent(x.code):'/eventos/'+x.events.id});
 for(const x of (p.data||[]))items.push({id:x.id,title:x.title,day:x.day,type:'trip',href:'/trip?plan='+x.id});
 }
 items.sort((a,b)=>a.day.localeCompare(b.day)||(a.time||'').localeCompare(b.time||''));
 return <DiscoveryPage panel={{base:"/perfil",tab:"calendario"}} title="Mi calendario" back="/perfil" es="Tus actividades personales, citas, reservas, boletos y viajes en un solo lugar." en="Personal activities, appointments, bookings, tickets and trips in one place."><ResultNotice ok={sp.resultado}/>
 <Section es="Vista mensual" en="Monthly view"><div className="discovery-actions" style={{justifyContent:'space-between'}}><Link className="discovery-secondary" href={'?month='+offset(-1)} aria-label="Mes anterior / Previous month">‹</Link><strong><LocalDate value={month} month/></strong><Link className="discovery-secondary" href={'?month='+offset(1)} aria-label="Próximo mes / Next month">›</Link></div>
 <div className="discovery-calendar">{[['D','S'],['L','M'],['M','T'],['M','W'],['J','T'],['V','F'],['S','S']].map(([es,en],i)=><div className="weekday" key={i}><T es={es} en={en}/></div>)}{monthDates(month).map((day,i)=>{const n=items.filter(x=>x.day===day).length;return day?<a href={'#day-'+day} className={'day'+(day===today?' today':'')} key={day}>{Number(day.slice(-2))}{n>0&&<em>{n}</em>}</a>:<div key={'empty'+i}/>})}</div>
 <Link href={'?month='+today.slice(0,7)} className="discovery-secondary"><T es="Ir a hoy" en="Go to today"/></Link></Section>
 <Section es="Añadir una actividad" en="Add an activity"><form action={addActivity}><Field es="Título" en="Title"><input name="title" required minLength={2} maxLength={100}/></Field><Field es="Fecha" en="Date"><input type="date" name="day" required defaultValue={month===today.slice(0,7)?today:start}/></Field><Field es="Hora (opcional)" en="Time (optional)"><input type="time" name="time"/></Field><Field es="Notas" en="Notes"><input name="notes" maxLength={500}/></Field><Submit es="Añadir al calendario" en="Add to calendar"/></form></Section>
 <Section es="Agenda" en="Agenda">{failed&&<NoItems es="Algunos datos no están disponibles." en="Some data is unavailable."/>}{!items.length&&<NoItems es="No hay actividades en este mes." en="No activities this month."/>}{[...new Set(items.map(x=>x.day))].map(day=><div key={day} id={'day-'+day} style={{marginBottom:14,scrollMarginTop:100}}><h4><LocalDate value={day}/></h4><div className="discovery-list">{items.filter(x=>x.day===day).map(x=><div className="discovery-item" key={x.type+x.id}><small><T es={labels[x.type][0]} en={labels[x.type][1]}/>{x.time?' · '+x.time:''}{x.status&&<> · <Chip status={x.status}/></>}</small><h4>{x.href?<Link href={x.href}>{x.title}</Link>:x.title}</h4>{x.notes&&<p>{x.notes}</p>}{x.type==='manual'&&<form action={removeActivity}><input type="hidden" name="id" value={x.id}/><button className="discovery-secondary"><T es="Eliminar actividad" en="Remove activity"/></button></form>}</div>)}</div></div>)}</Section>
 <Link href="/perfil/alertas" className="discovery-secondary"><T es="Configurar recordatorios" en="Set up reminders"/></Link>
 </DiscoveryPage>
}
