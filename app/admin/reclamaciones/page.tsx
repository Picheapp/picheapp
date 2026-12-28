import {Kpis} from '@/components/Dash';
import {db,requireAdmin} from '@/lib/auth';
import {DiscoveryPage,Section,ResultNotice,NoItems} from '@/components/Discovery';
import {CaseCards,CASE_COLS,type CustomerCase} from '@/components/CustomerCases';
import {T} from '@/components/I18n';
export const dynamic='force-dynamic';
export default async function AdminCases({searchParams}:{searchParams:Promise<{resultado?:string;state?:string}>}){
 const sp=await searchParams;await requireAdmin('/admin/reclamaciones');const c=db();const state=['submitted','reviewing','resolved','closed'].includes(sp.state||'')?sp.state:'';
 let q=c?.from('customer_cases').select(CASE_COLS).order('updated_at',{ascending:false}).limit(150);if(state&&q)q=q.eq('state',state);const r=q?await q:null;
 const cases=(r?.data as unknown as CustomerCase[])||[];
 return <DiscoveryPage panel={{base:"/admin",tab:"reclamaciones"}} title="Reclamaciones" back="/admin" es="Revisión privada, seguimiento y resolución de las reclamaciones de clientes." en="Private review, follow-up and resolution of customer cases."><ResultNotice ok={sp.resultado}/><Kpis items={[{label:'Abiertos',value:cases.filter(x=>['submitted','reviewing'].includes(x.state)).length},{label:'Resueltos',value:cases.filter(x=>x.state==='resolved').length},{label:'En esta lista',value:cases.length}]}/><Section es="Casos de clientes" en="Customer cases"><form action="/admin/reclamaciones"><select name="state" defaultValue={state}><option value=""><T es="Todos" en="All"/></option><option value="submitted"><T es="Recibidas" en="Submitted"/></option><option value="reviewing"><T es="En revisión" en="In review"/></option><option value="resolved"><T es="Resueltas" en="Resolved"/></option><option value="closed"><T es="Cerradas" en="Closed"/></option></select><button className="discovery-primary"><T es="Filtrar" en="Filter"/></button></form>{r?.error&&<NoItems es="No se pudieron cargar los casos." en="Could not load cases."/>}<CaseCards cases={cases} role="admin"/></Section></DiscoveryPage>
}
