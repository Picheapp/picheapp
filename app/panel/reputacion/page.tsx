import Link from 'next/link';
import {db,requireSession} from '@/lib/auth';
import {manageableIds} from '@/lib/team';
import PanelShell from '../PanelShell';
import {Section,ResultNotice,NoItems} from '@/components/Discovery';
import {T,LocalDate} from '@/components/I18n';
import {CaseCards,CASE_COLS,type CustomerCase} from '@/components/CustomerCases';
export const dynamic='force-dynamic';
type Review={id:string;rating:number;body:string;reply:string|null;created_at:string;listings:{name:string}|null};
export default async function Reputation({searchParams}:{searchParams:Promise<{resultado?:string}>}){
 const sp=await searchParams,se=await requireSession('/panel/reputacion'),c=db(),ids=await manageableIds(se);
 let cases:CustomerCase[]=[],reviews:Review[]=[],failed=false;
 if(c&&ids.length){const [a,b]=await Promise.all([c.from('customer_cases').select(CASE_COLS).in('listing_id',ids).order('updated_at',{ascending:false}).limit(100),c.from('reviews').select('id,rating,body,reply,created_at,listings(name)').in('listing_id',ids).eq('status','approved').order('created_at',{ascending:false}).limit(100)]);cases=(a.data as unknown as CustomerCase[])||[];reviews=(b.data as unknown as Review[])||[];failed=!!(a.error||b.error);}
 const average=reviews.length?(reviews.reduce((s,x)=>s+Number(x.rating),0)/reviews.length).toFixed(1):'—';
 return <PanelShell se={se} tab="reputacion" subtitle="Centro de reputación" empty={!ids.length}><div className="discovery"><header className="discovery-intro"><h2><T es="Centro de reputación" en="Reputation center"/></h2><p><T es="Supervisa reseñas, atención al cliente y reclamaciones privadas." en="Monitor reviews, customer service and private cases."/></p></header><ResultNotice ok={sp.resultado}/>{failed&&<NoItems es="Algunos datos no están disponibles." en="Some data is unavailable."/>}
 <div className="discovery-kpis"><div><b>{average}</b><span><T es="Valoración reciente" en="Recent rating"/></span></div><div><b>{reviews.length}</b><span><T es="Reseñas recientes" en="Recent reviews"/></span></div><div><b>{reviews.filter(x=>!x.reply).length}</b><span><T es="Sin respuesta" en="Unanswered"/></span></div><div><b>{cases.filter(x=>['submitted','reviewing'].includes(x.state)).length}</b><span><T es="Casos abiertos" en="Open cases"/></span></div></div>
 <Section es="Reseñas recientes" en="Recent reviews">{!reviews.length&&<NoItems es="Todavía no hay reseñas aprobadas." en="No approved reviews yet."/>}<div className="discovery-list">{reviews.slice(0,10).map(x=><div className="discovery-item" key={x.id}><strong>{x.rating}/5 · {x.listings?.name}</strong><small><LocalDate value={x.created_at}/></small><p>{x.body}</p>{x.reply&&<p><T es="Respuesta:" en="Reply:"/> {x.reply}</p>}</div>)}</div><Link className="discovery-secondary" href="/panel?tab=resenas"><T es="Gestionar reseñas" en="Manage reviews"/></Link></Section>
 <Section es="Reclamaciones privadas" en="Private cases"><CaseCards cases={cases} role="merchant"/></Section>
 </div></PanelShell>
}
