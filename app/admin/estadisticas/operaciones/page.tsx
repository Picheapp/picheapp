import SubShell from '@/components/panel/SubShell';
import { db, requireAdmin } from '@/lib/auth';
import { queueSources, sortQueues, TARGET_HOURS, type QueueRow } from '@/lib/admin-operations-metrics';
import { OperationsReport } from '../operations-directory-ui';
export const dynamic='force-dynamic';
export const metadata={title:'Operaciones — Pichea'};
export default async function OperationsPage(){
  await requireAdmin('/admin/estadisticas/operaciones');
  const c=db();
  const now=Date.now();
  const deadline=new Date(now-TARGET_HOURS*3600000).toISOString();
  const rows=await Promise.all(queueSources.map(async ({key,label,href,table,status}):Promise<QueueRow>=>{
    const entry={key,label,href,count:null,overdue:null,oldest:null};
    if(!c)return entry;
    // reviews.created_at is the review date, not when moderation was requested.
    const ageAvailable=key!=='reviews';
    const [current,late,first]=await Promise.all([
      c.from(table).select('id',{head:true,count:'exact'}).eq('status',status),
      ageAvailable?c.from(table).select('id',{head:true,count:'exact'}).eq('status',status).lte('created_at',deadline):null,
      ageAvailable?c.from(table).select('created_at').eq('status',status).order('created_at',{ascending:true}).limit(1):null,
    ]);
    return {...entry,count:current.error?null:current.count,overdue:late?.error?null:late?.count??null,oldest:first?.error?null:first?.data?.[0]?.created_at??null};
  }));
  return <SubShell base="/admin" tab="estadisticas" title="Operaciones" subtitle="Qué requiere atención y desde cuándo" back="/admin/estadisticas"><OperationsReport rows={sortQueues(rows)} now={now}/></SubShell>;
}
