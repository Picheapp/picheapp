import Link from 'next/link';
import {db,featureOn} from '@/lib/auth';
import {events as editorialEvents} from '@/app/cartelera/events';
import {prDate} from '@/lib/community-rules';
import {townName,matchesTown} from '@/lib/discovery';
import {weekOf,openState} from '@/lib/hours';
import {DiscoveryPage,Section,Field,TownSelect,Submit,NoItems} from '@/components/Discovery';
import {T,LocalDate,Tx} from '@/components/I18n';
export const dynamic='force-dynamic';
type Listing={id:string;name:string;town:string;category:string;photo_url:string|null;hours:string|null;week_hours:unknown};
type Event={id:string;title:string;town:string|null;starts_at:string;photo_url:string|null;price:number};
type Offer={id:string;title:string;price:number;photo_url:string|null;quantity:number|null;sold:number;listings:{name:string;town:string;status:string}|null};
export default async function Radar({searchParams}:{searchParams:Promise<{town?:string;period?:string}>}){
 const sp=await searchParams,town=townName(sp.town||'')||'',period=sp.period==='today'?'today':'week',today=prDate(),end=new Date(today+'T00:00:00-04:00');end.setUTCDate(end.getUTCDate()+(period==='today'?1:7));
 const eventsEnabled=await featureOn('feature_events');
 const external=eventsEnabled?editorialEvents.filter(x=>Date.parse(x.endsAt)>Date.now()&&Date.parse(x.startsAt)<end.getTime()&&matchesTown(x.town,town)):[];
 const c=db();let events:Event[]=[],offers:Offer[]=[],places:Listing[]=[],failed=!c;
 if(c){
 let l=c.from('listings').select('id,name,town,category,photo_url,hours,week_hours').eq('status','approved').not('photo_url','is',null).limit(250);
 let e=c.from('events').select('id,title,town,starts_at,photo_url,price').eq('status','approved').gte('starts_at',new Date().toISOString()).lt('starts_at',end.toISOString()).order('starts_at').limit(60);
 if(town){l=l.ilike('town',town);e=e.ilike('town',town);}
 let d=c.from('deals').select('id,title,price,photo_url,quantity,sold,listings!inner(name,town,status)').eq('status','approved').eq('listings.status','approved').gt('ends_at',new Date().toISOString()).order('ends_at').limit(100);
 if(town)d=d.ilike('listings.town',town);
 const [er,dr,lr]=await Promise.all([e,d,l]);failed=!!(er.error||dr.error||lr.error);
 events=eventsEnabled?((er.data as unknown as Event[])||[]):[];offers=((dr.data as unknown as Offer[])||[]).filter(x=>matchesTown(x.listings?.town,town)&&(!x.quantity||x.sold<x.quantity)).slice(0,24);
 places=((lr.data as unknown as Listing[])||[]).filter(x=>openState(weekOf(x))?.open).slice(0,24);
 }
 return <DiscoveryPage title="Pichea Radar" es="Descubre eventos próximos, promociones vigentes y negocios abiertos según su horario publicado." en="Discover upcoming events, current offers and businesses open according to their listed hours.">
 <Section es="Explorar Puerto Rico" en="Explore Puerto Rico"><form action="/radar"><Field es="Municipio" en="Municipality"><TownSelect value={town}/></Field><Field es="Eventos" en="Events"><select name="period" defaultValue={period}><option value="today"><T es="Hoy" en="Today"/></option><option value="week"><T es="Próximos 7 días" en="Next 7 days"/></option></select></Field><Submit es="Ver resultados" en="Show results"/></form></Section>
 {failed&&<NoItems es="Algunos datos no están disponibles en este momento." en="Some data is currently unavailable."/>}
 <Section es="Eventos próximos" en="Upcoming events"><div className="discovery-grid">{events.map(x=><Link className="discovery-item" key={x.id} href={'/eventos/'+x.id}>{x.photo_url&&<img src={x.photo_url} alt=""/>}<h4>{x.title}</h4><small>{x.town} · <LocalDate value={x.starts_at}/></small><b>{Number(x.price)>0?'$'+Number(x.price).toFixed(2):<T es="Gratis" en="Free"/>}</b></Link>)}{external.map(x=><Link className="discovery-item" key={x.slug} href={'/cartelera/'+x.slug}><small><T es="Evento externo" en="External event"/> · {x.source}</small><h4>{x.title}</h4><small>{x.town} · <LocalDate value={x.startsAt}/></small><b><T es="Ver detalles" en="View details"/></b></Link>)}</div>{!events.length&&!external.length&&<NoItems es="No hay eventos publicados para este filtro." en="No published events match this filter."/>}</Section>
 <Section es="Ofertas vigentes" en="Current offers"><div className="discovery-grid">{offers.map(x=><Link className="discovery-item" key={x.id} href={'/ofertas/'+x.id}>{x.photo_url&&<img src={x.photo_url} alt=""/>}<h4>{x.title}</h4><small>{x.listings?.name} · {x.listings?.town}</small><b>${Number(x.price).toFixed(2)}</b></Link>)}</div>{!offers.length&&<NoItems es="No hay ofertas vigentes para este filtro." en="No current offers match this filter."/>}</Section>
 <Section es="Abiertos según su horario" en="Open according to listed hours"><div className="discovery-grid">{places.map(x=><Link className="discovery-item" key={x.id} href={'/negocio/'+encodeURIComponent(x.id)}>{x.photo_url&&<img src={x.photo_url} alt=""/>}<h4>{x.name}</h4><small>{x.town} · <Tx text={x.category}/></small></Link>)}</div>{!places.length&&<NoItems es="No encontramos negocios con horario disponible para este filtro." en="No matching businesses with available opening hours."/>}<p className="discovery-hint"><T es="Confirma el horario y la disponibilidad directamente con el negocio." en="Confirm hours and availability with the business."/></p></Section>
 <Link className="discovery-secondary" href="/perfil/alertas"><T es="Activar alertas inteligentes" en="Set up smart alerts"/></Link>
 </DiscoveryPage>
}
