'use server';
import { db, requireSession, requireAdmin, notify, audit } from '@/lib/auth';
import { formText as t, int, uid, done } from '@/lib/operations';
import { manageableIds } from '@/lib/team';
import { validDay,validTime,townName,CASE_CATEGORIES,caseCanMessage,nextCaseStates,ALERT_TYPES } from '@/lib/discovery';

const calendar='/perfil/calendario',trips='/trip',cases='/perfil/reclamaciones',alerts='/perfil/alertas';
export async function addActivity(fd:FormData){
 const s=await requireSession(calendar),c=db(),title=t(fd,'title',100),day=t(fd,'day',10),time=t(fd,'time',5), notes=t(fd,'notes',500);
 if(!c||title.length<2||!validDay(day)||!validTime(time))done(calendar,false);
 const count=await c.from('personal_activities').select('id',{count:'exact',head:true}).eq('user_id',s.user.id);
 if(count.error||(count.count||0)>=300)done(calendar,false);
 const r=await c.from('personal_activities').insert({user_id:s.user.id,title,day,at_time:time||null,notes});done(calendar,!r.error);
}
export async function removeActivity(fd:FormData){
 const s=await requireSession(calendar),c=db(),id=t(fd,'id');if(!c||!uid(id))done(calendar,false);
 const r=await c.from('personal_activities').delete().eq('id',id).eq('user_id',s.user.id).select('id').maybeSingle();done(calendar,!!r.data&&!r.error);
}
export async function createTrip(fd:FormData){
 const s=await requireSession(trips),c=db(),title=t(fd,'title',100),day=t(fd,'day',10),town=townName(t(fd,'town',70)),rawBudget=t(fd,'budget',20),budget=rawBudget?Number(rawBudget):null;
 if(!c||title.length<2||!validDay(day)||town===null||budget!==null&&(!Number.isFinite(budget)||budget<0||budget>100000))done(trips,false);
 const count=await c.from('trip_plans').select('id',{count:'exact',head:true}).eq('user_id',s.user.id);
 if(count.error||(count.count||0)>=40)done(trips,false);
 const r=await c.from('trip_plans').insert({user_id:s.user.id,title,day,town,budget}).select('id').single();
 if(r.error||!r.data)done(trips,false);done(trips+'?plan='+r.data.id,true);
}
export async function manageTrip(fd:FormData){
 const s=await requireSession(trips),c=db(),id=t(fd,'trip_id'),op=t(fd,'operation'),path=trips+'?plan='+encodeURIComponent(id);
 if(!c||!uid(id))done(trips,false);
 const {data:plan}=await c.from('trip_plans').select('id,town').eq('id',id).eq('user_id',s.user.id).maybeSingle();if(!plan)done(trips,false);
 if(op==='delete'){const r=await c.from('trip_plans').delete().eq('id',id).eq('user_id',s.user.id);done(trips,!r.error);}
 const stop=t(fd,'stop_id');
 if(op==='remove'&&uid(stop)){const r=await c.from('trip_stops').delete().eq('id',stop).eq('trip_id',id).select('id').maybeSingle();done(path,!!r.data&&!r.error);}
 const position=int(fd,'position',1,30),time=t(fd,'time',5),notes=t(fd,'notes',400);
 if(!position||!validTime(time))done(path,false);
 if(op==='edit'&&uid(stop)){const r=await c.from('trip_stops').update({position,at_time:time||null,notes}).eq('id',stop).eq('trip_id',id).select('id').maybeSingle();done(path,!!r.data&&!r.error);}
 if(op==='add'){
  const listing=t(fd,'listing_id',200);
  const {data:l}=await c.from('listings').select('id').eq('id',listing).eq('status','approved').maybeSingle();if(!l)done(path,false);
  const count=await c.from('trip_stops').select('id',{count:'exact',head:true}).eq('trip_id',id);
  if(count.error||(count.count||0)>=30)done(path,false);
  const r=await c.from('trip_stops').insert({trip_id:id,listing_id:listing,position,at_time:time||null,notes});done(path,!r.error);
 }
 done(path,false);
}
export async function openCase(fd:FormData){
 const s=await requireSession(cases),c=db(),[kind,source]=t(fd,'source',100).split(':'),subject=t(fd,'subject',100),body=t(fd,'body',1800),category=t(fd,'category',30);
 if(!c||!uid(source||'')||!['booking','order'].includes(kind)||subject.length<3||body.length<10||!Object.hasOwn(CASE_CATEGORIES,category))done(cases,false);
 const r=kind==='booking'?await c.from('bookings').select('listing_id').eq('id',source).eq('user_id',s.user.id).maybeSingle():await c.from('orders').select('listing_id').eq('id',source).eq('buyer_id',s.user.id).maybeSingle();
 if(!r.data||r.error)done(cases,false);
 const count=await c.from('customer_cases').select('id',{count:'exact',head:true}).eq('user_id',s.user.id).in('state',['submitted','reviewing']);
 if(count.error||(count.count||0)>=10)done(cases,false);
 const created=await c.from('customer_cases').insert({user_id:s.user.id,listing_id:r.data.listing_id,source_kind:kind,source_id:source,category,subject,body}).select('id').maybeSingle();
 if(!created.data||created.error)done(cases,false);
 const {data:l}=await c.from('listings').select('owner_id').eq('id',r.data.listing_id).maybeSingle();
 await notify(l?.owner_id,'Recibiste una reclamación privada en Pichea. / You received a private customer case.','/panel/reputacion');
 done(cases,true);
}
export async function replyCase(fd:FormData){
 const id=t(fd,'id'),role=t(fd,'role'),path=role==='admin'?'/admin/reclamaciones':role==='merchant'?'/panel/reputacion':cases;
 const s=role==='admin'?await requireAdmin(path):await requireSession(path),c=db(),body=t(fd,'body',1800);
 if(!c||!uid(id)||body.length<2||!['customer','merchant','admin'].includes(role))done(path,false);
 const {data:row}=await c.from('customer_cases').select('id,user_id,listing_id,state').eq('id',id).maybeSingle();
 if(!row||!caseCanMessage(row.state))done(path,false);
 if(role==='customer'&&row.user_id!==s.user.id)done(path,false);
 if(role==='merchant'&&!(await manageableIds(s)).includes(row.listing_id))done(path,false);
 const r=await c.from('case_messages').insert({case_id:id,actor_id:s.user.id,role,body});
 if(r.error)done(path,false);
 await c.from('customer_cases').update({updated_at:new Date().toISOString()}).eq('id',id);
 if(role!=='customer')await notify(row.user_id,'Hay una respuesta a tu reclamación. / New response to your case.',cases);
 if(role!=='merchant'){const {data:l}=await c.from('listings').select('owner_id').eq('id',row.listing_id).maybeSingle();await notify(l?.owner_id,'Hay una respuesta a una reclamación. / New case response.','/panel/reputacion');}
 done(path,true);
}
export async function updateCase(fd:FormData){
 const path='/admin/reclamaciones',s=await requireAdmin(path),c=db(),id=t(fd,'id'),state=t(fd,'state'),body=t(fd,'body',1800);
 if(!c||!uid(id)||body.length<3)done(path,false);
 const {data:row}=await c.from('customer_cases').select('state,user_id,listing_id').eq('id',id).maybeSingle();
 if(!row||!nextCaseStates(row.state).includes(state))done(path,false);
 const r=await c.rpc('resolve_customer_case',{p_case:id,p_actor:s.user.id,p_from:row.state,p_to:state,p_body:body});if(!r.data||r.error)done(path,false);
 await audit(s.user.email,'case_'+state,id);await notify(row.user_id,'Cambió el estado de tu reclamación. / Your case status changed.',cases);
 const {data:l}=await c.from('listings').select('owner_id').eq('id',row.listing_id).maybeSingle();await notify(l?.owner_id,'Cambió el estado de una reclamación. / A case status changed.','/panel/reputacion');
 done(path,true);
}
export async function saveAlert(fd:FormData){
 const s=await requireSession(alerts),c=db(),kind=t(fd,'kind'),town=townName(t(fd,'town',70)),locale=t(fd,'locale')==='en'?'en':'es';
 if(!c||!Object.hasOwn(ALERT_TYPES,kind)||town===null)done(alerts,false);
 const ct=await c.from('smart_alert_rules').select('id',{count:'exact',head:true}).eq('user_id',s.user.id);
 if(ct.error||(ct.count||0)>=15)done(alerts,false);
 const r=await c.from('smart_alert_rules').upsert({user_id:s.user.id,kind,town:kind==='reminders'?'':town,locale,enabled:true},{onConflict:'user_id,kind,town'});done(alerts,!r.error);
}
export async function changeAlert(fd:FormData){
 const s=await requireSession(alerts),c=db(),id=t(fd,'id'),op=t(fd,'operation');
 if(!c||!uid(id)||!['delete','enable','pause'].includes(op))done(alerts,false);
 const q=op==='delete'?c.from('smart_alert_rules').delete():c.from('smart_alert_rules').update({enabled:op==='enable'});
 const r=await q.eq('id',id).eq('user_id',s.user.id).select('id').maybeSingle();done(alerts,!!r.data&&!r.error);
}
export async function checkAlerts(){
 const s=await requireSession(alerts),c=db();if(!c)done(alerts,false);
 const r=await c.rpc('dispatch_smart_alerts',{p_user:s.user.id});done(alerts,!r.error);
}
