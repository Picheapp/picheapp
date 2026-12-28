import SubShell from '@/components/panel/SubShell';
import { requireAdmin, db } from '@/lib/auth';
import { DEMAND_KINDS, summarizeAcquisition, summarizeDemand } from '@/lib/demand-metrics';
import DemandReport from './DemandReport';
export const dynamic='force-dynamic';

export default async function DemandPage({searchParams}:{searchParams:Promise<{dias?:string;vista?:string}>}) {
 await requireAdmin('/admin/estadisticas/demanda');
 const sp=await searchParams;
 const days=[7,30,90].includes(Number(sp.dias)) ? Number(sp.dias) : 30;
 const c=db();
 const now=new Date();
 const since=new Date(now.getTime()-days*864e5).toISOString();
 const tab=sp.vista==='origen'?'origen':'búsqueda';
 let rows: Parameters<typeof summarizeDemand>[0] | null = null;
 if (c) {
  const pageSize=500;
  const maxPages=16;
  const pending: Parameters<typeof summarizeDemand>[0][number][]=[];
  const kinds=tab==='origen'?['acquisition_v1']:[...DEMAND_KINDS.slice(0,3)];
  let cursor:number|null=null;
  for (let page=0;page<maxPages;page++) {
   let request=c.from('pichea_events').select('id,listing_id,kind,q,town,visitor,created_at')
    .in('kind',kinds).gte('created_at',since).lte('created_at',now.toISOString()).order('id',{ascending:false}).limit(pageSize);
   if(cursor!==null) request=request.lt('id',cursor);
   const {data,error}=await request;
   if(error||!data) break;
   pending.push(...data);
   if(data.length<pageSize) {rows=pending;break;}
   cursor=data[data.length-1].id;
  }
 }
 return <SubShell base="/admin" tab="estadisticas" title="Informes de demanda" subtitle="Lo que la gente busca y de dónde llega" back="/admin/estadisticas">
  <DemandReport period={days} tab={tab} demand={tab==='búsqueda'&&rows?summarizeDemand(rows,now.getTime()):null}
   acquisition={tab==='origen'&&rows?summarizeAcquisition(rows):null}/>
 </SubShell>;
}
