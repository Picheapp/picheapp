import SubShell from '@/components/panel/SubShell';
import { db, requireAdmin } from '@/lib/auth';
import { ACTION_KINDS } from '@/lib/stats';
import { directoryHealth, listingGaps, type InventoryRow } from '@/lib/admin-operations-metrics';
import { DirectoryReport } from '../operations-directory-ui';
export const dynamic='force-dynamic';
export const metadata={title:'Salud del directorio — Pichea'};
const fields='id,name,town,claimed,photo_url,hours,week_hours,lat,lng';
async function approvedInventory(c:NonNullable<ReturnType<typeof db>>){
  const page=500,max=3500;
  const rows:InventoryRow[]=[];
  for(let i=0;i<=max;i+=page){
    const result=await c.from('listings').select(fields).eq('status','approved').order('id').range(i,i+page-1);
    if(result.error||!result.data)return {complete:false,rows};
    if(i===max&&result.data.length>0)return {complete:false,rows};
    rows.push(...result.data as InventoryRow[]);
    if(result.data.length<page)return {complete:true,rows};
  }
  return {complete:false,rows};
}
export default async function DirectoryPage({searchParams}:{searchParams:Promise<{ficha?:string}>}){
  await requireAdmin('/admin/estadisticas/directorio');
  const {ficha}=await searchParams;
  const c=db();
  if(!c)return <SubShell base="/admin" tab="estadisticas" title="Salud del directorio" subtitle="Fichas publicadas que necesitan atención" back="/admin/estadisticas"><DirectoryReport inventory={null} examples={[]} selected={null} score={null}/></SubShell>;
  const { rows, complete }=await approvedInventory(c);
  const examples=rows.filter(r=>Object.values(listingGaps(r)).some(Boolean)).slice(0,8);
  const selected=typeof ficha==='string'?rows.find(x=>x.id===ficha)??null:null;
  const cutoff=new Date(Date.now()-30*86400000).toISOString();
  let score=null;
  if(selected){
    const [views,actions,bookings]=await Promise.all([
      c.from('pichea_events').select('id',{head:true,count:'exact'}).eq('listing_id',selected.id).eq('kind','view').gte('created_at',cutoff),
      c.from('pichea_events').select('id',{head:true,count:'exact'}).eq('listing_id',selected.id).in('kind',[...ACTION_KINDS]).gte('created_at',cutoff),
      c.from('bookings').select('id',{head:true,count:'exact'}).eq('listing_id',selected.id).eq('status','confirmed').gte('created_at',cutoff),
    ]);
    score={views:views.error?null:views.count,actions:actions.error?null:actions.count,bookings:bookings.error?null:bookings.count};
  }
  return <SubShell base="/admin" tab="estadisticas" title="Salud del directorio" subtitle="Fichas publicadas que necesitan atención" back="/admin/estadisticas"><DirectoryReport inventory={complete?directoryHealth(rows):null} examples={examples} selected={selected} score={score}/></SubShell>;
}
