'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db, requireSession } from '@/lib/auth';
import { isDate, isWindow, readSchedule, type ResourceSchedule } from '@/lib/resource-schedule';

export async function saveResourceSchedule(form: FormData) {
  const se=await requireSession('/panel/recursos');
  const id=String(form.get('id')||'');
  const c=db();
  if(!c || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id))redirect('/panel/recursos?error=horario');
  const {data:r}=await c.from('resources').select('id,listing_id,booking_schedule').eq('id',id).maybeSingle();
  if(!r)redirect('/panel/recursos?error=horario');
  const {data:l}=await c.from('listings').select('owner_id,booking_mode').eq('id',r.listing_id).maybeSingle();
  if(!l || l.booking_mode!=='slot' || (!se.isAdmin && l.owner_id!==se.user.id))redirect('/panel/recursos?error=permiso');
  const url='/panel/recursos?'+(se.isAdmin?'listing='+encodeURIComponent(r.listing_id)+'&':'');
  const existing=readSchedule(r.booking_schedule);
  if(r.booking_schedule && !existing)redirect(url+'error=guardar');
  const schedule:ResourceSchedule={week:form.get('custom')==='on'?{}:null,blocks:(existing?.blocks||[]).filter((_,i)=>form.get('remove_'+i)!=='on')};
  if(schedule.week)for(let i=0;i<7;i++){
    if(form.get('open_'+i)!=='on')continue;
    const start=String(form.get('start_'+i)||''),end=String(form.get('end_'+i)||'');
    if(!isWindow(start,end))redirect(url+'error=horario');
    schedule.week[i]={start,end};
  }
  const date=String(form.get('block_date')||''), start=String(form.get('block_start')||''), end=String(form.get('block_end')||'');
  if(date||start||end){
    if(!isDate(date)||((start||end)&&!isWindow(start,end))||schedule.blocks.length>=60)redirect(url+'error=horario');
    schedule.blocks.push({date,...(start?{start,end}:{})});
  }
  const value=schedule.week!==null||schedule.blocks.length?schedule:null;
  let update=c.from('resources').update({booking_schedule:value}).eq('id',r.id).eq('listing_id',r.listing_id);
  update=r.booking_schedule==null?update.is('booking_schedule',null):update.eq('booking_schedule',JSON.stringify(r.booking_schedule));
  const {data,error}=await update.select('id').maybeSingle();
  if(error||!data)redirect(url+'error=guardar');
  revalidatePath('/panel/recursos');
  revalidatePath('/negocio/[id]','page');
  redirect(url+'ok=horario');
}
