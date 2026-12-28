import Link from 'next/link';
import {db,requireSession} from '@/lib/auth';
import {createTrip,manageTrip} from '@/app/actions/discovery';
import {DiscoveryPage,Section,Field,TownSelect,Submit,NoItems,ResultNotice} from '@/components/Discovery';
import {T,LocalDate} from '@/components/I18n';
import {prDate} from '@/lib/community-rules';
import {uid} from '@/lib/operations';
export const dynamic='force-dynamic';
type Plan={id:string;title:string;day:string;town:string;budget:number|null};
type Place={id:string;name:string;town:string};
type Stop={id:string;listing_id:string;position:number;at_time:string|null;notes:string;listings:Place|null};
export default async function Trip({searchParams}:{searchParams:Promise<{plan?:string;resultado?:string}>}){
 const sp=await searchParams,s=await requireSession('/trip'),c=db();
 const list=c?await c.from('trip_plans').select('id,title,day,town,budget').eq('user_id',s.user.id).order('day').limit(40):null;
 const plans=(list?.data as Plan[])||[],plan=plans.find(x=>x.id===sp.plan)||(!sp.plan?plans[0]:undefined);let stops:Stop[]=[],places:Place[]=[];
 if(c&&plan&&uid(plan.id)){
 let q=c.from('listings').select('id,name,town').eq('status','approved').order('name').limit(300);if(plan.town)q=q.ilike('town',plan.town);
 const [sr,lr]=await Promise.all([c.from('trip_stops').select('id,listing_id,position,at_time,notes,listings(id,name,town)').eq('trip_id',plan.id).order('position').order('created_at'),q]);
 stops=(sr.data as unknown as Stop[])||[];places=((lr.data as Place[])||[]).filter(x=>!stops.some(y=>y.listing_id===x.id));
 }
 return <DiscoveryPage panel={{base:"/perfil",tab:"trip"}} title="Pichea Trip" back="/perfil" es="Organiza tu próxima salida por Puerto Rico, guarda paradas y llévalas a tu calendario." en="Plan your next Puerto Rico outing, save stops and add it to your calendar."><ResultNotice ok={sp.resultado}/>
 <Section es="Crear un itinerario" en="Create an itinerary"><form action={createTrip}><Field es="Nombre del viaje" en="Trip name"><input name="title" required maxLength={100}/></Field><Field es="Fecha" en="Date"><input name="day" type="date" defaultValue={prDate()} required/></Field><Field es="Municipio" en="Municipality"><TownSelect/></Field><Field es="Presupuesto (USD, opcional)" en="Budget (USD, optional)"><input type="number" min="0" max="100000" step=".01" name="budget"/></Field><Submit es="Crear viaje" en="Create trip"/></form></Section>
 <Section es="Mis viajes" en="My trips"><div className="discovery-list">{plans.map(x=><Link key={x.id} href={'/trip?plan='+x.id} className="discovery-item"><h4>{x.title}{plan?.id===x.id?' ✓':''}</h4><small><LocalDate value={x.day}/> · {x.town||'Puerto Rico'} {x.budget!==null?' · $'+x.budget:''}</small></Link>)}</div>{!plans.length&&<NoItems es="Crea tu primer itinerario." en="Create your first itinerary."/>}</Section>
 {plan&&<Section es="Paradas del itinerario" en="Itinerary stops"><h4>{plan.title}</h4><div className="discovery-list">{stops.map(x=><div className="discovery-item" key={x.id}><Link href={'/negocio/'+encodeURIComponent(x.listing_id)}>{x.position}. {x.listings?.name||x.listing_id}</Link><form action={manageTrip}><input type="hidden" name="trip_id" value={plan.id}/><input type="hidden" name="stop_id" value={x.id}/><input type="hidden" name="operation" value="edit"/><Field es="Orden" en="Order"><input name="position" type="number" min="1" max="30" defaultValue={x.position} required/></Field><Field es="Hora" en="Time"><input name="time" type="time" defaultValue={x.at_time||''}/></Field><Field es="Notas" en="Notes"><input name="notes" maxLength={400} defaultValue={x.notes}/></Field><Submit es="Guardar" en="Save"/></form><form action={manageTrip}><input type="hidden" name="trip_id" value={plan.id}/><input type="hidden" name="stop_id" value={x.id}/><button className="discovery-secondary" name="operation" value="remove"><T es="Quitar parada" en="Remove stop"/></button></form></div>)}</div>
 {places.length>0&&<form action={manageTrip} style={{marginTop:14}}><input type="hidden" name="trip_id" value={plan.id}/><input type="hidden" name="operation" value="add"/><Field es="Añadir negocio" en="Add business"><select name="listing_id" required>{places.map(x=><option key={x.id} value={x.id}>{x.name} · {x.town}</option>)}</select></Field><Field es="Orden" en="Order"><input name="position" type="number" min="1" max="30" defaultValue={Math.min(30,stops.length+1)} required/></Field><Field es="Hora" en="Time"><input name="time" type="time"/></Field><Submit es="Añadir parada" en="Add stop"/></form>}
 {!places.length&&<NoItems es="No hay más negocios disponibles para esta selección." en="No additional businesses available for this selection."/>}
 <div className="discovery-actions" style={{marginTop:14}}><Link className="discovery-secondary" href="/mapa"><T es="Ver mapa" en="View map"/></Link><Link className="discovery-secondary" href="/perfil/calendario"><T es="Ver calendario" en="View calendar"/></Link><form action={manageTrip}><input type="hidden" name="trip_id" value={plan.id}/><button className="discovery-secondary" name="operation" value="delete"><T es="Eliminar viaje" en="Delete trip"/></button></form></div><p className="discovery-hint"><T es="El itinerario no confirma reservas ni calcula rutas automáticamente." en="An itinerary does not confirm bookings or automatically calculate routes."/></p></Section>}
 </DiscoveryPage>
}
