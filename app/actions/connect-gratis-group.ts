'use server';

import { notFound, redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { audit, db, requireSession, requireSys } from '@/lib/auth';
import { formatPhone } from '@/lib/connect-card';
import { connectEnabled, safeEmail, validCardId, validSlug, value } from '@/lib/connect-server';

function guard() { if (!connectEnabled()) notFound(); }
function result(path:string, listing:string, ok:boolean, msg:string, anchor:string):never {
  redirect(path+'?'+new URLSearchParams({...(listing?{listing}:{}),[ok?'ok':'error']:msg})+anchor);
}

export async function approveGratisGroup(f:FormData) {
  guard();
  const s=await requireSys(), c=db(), listing=value(f,'listing_id',120), slug=value(f,'slug',60);
  const path='/sistema/connect', anchor='#membresia-connect';
  if(!c||!listing||!validSlug(slug)||slug==='c'||value(f,'group_verified',3)!=='yes')
    return result(path,listing,false,'Confirma que verificaste el negocio en el grupo y revisa su enlace.',anchor);
  const own=await c.from('listings').select('owner_id').eq('id',listing).maybeSingle();
  if(!own.data?.owner_id) return result(path,listing,false,'El negocio necesita un dueño asignado.',anchor);
  const r=await c.rpc('connect_approve_gratis_group',{p_listing:listing,p_owner:own.data.owner_id,p_slug:slug});
  if(r.data!=='ok'||r.error) {
    const message=r.data==='existing'?'Este negocio ya tiene historial de Connect. No se cambió su acceso.':r.data==='listing'?'Verifica el dueño y que el negocio esté aprobado.':r.data==='slug'?'El enlace ya existe o no es válido.':'No se pudo activar la oferta. Verifica la configuración de GRATIS2027.';
    return result(path,listing,false,message,anchor);
  }
  await audit(s.user.email,'connect.gratis.group.approve',listing);
  revalidatePath(path);
  result(path,listing,true,'GRATIS2027 activado: un año, dos tarjetas y un usuario adicional. Sin cobros.',anchor);
}

export async function assignGratisMember(f:FormData) {
  guard();
  const path='/panel/connect', anchor='#usuario-adicional', s=await requireSession(path), c=db();
  const listing=value(f,'listing_id',120), remove=value(f,'remove',3)==='yes';
  const email=safeEmail(value(f,'email',254))?.toLowerCase(), card=value(f,'card_id',36);
  if(!c||!listing||(!remove&&(!email||email===s.user.email?.toLowerCase()||!validCardId(card))))
    return result(path,listing,false,'Escoge una tarjeta y un correo distinto al del dueño.',anchor);
  const r=await c.rpc('connect_assign_gratis_member',{p_listing:listing,p_actor:s.user.id,p_card:remove?null:card,p_email:remove?null:email});
  if(r.error||r.data!==true) return result(path,listing,false,'No se pudo cambiar el acceso. Verifica la tarjeta y que la oferta siga activa.',anchor);
  await audit(s.user.email,remove?'connect.gratis.member.remove':'connect.gratis.member.assign',listing);
  revalidatePath(path);
  result(path,listing,true,remove?'Quitaste el acceso adicional.':'Acceso listo. Comparte el enlace con esa persona para que entre con su correo.',anchor);
}

export async function saveGratisMemberCard(f:FormData) {
  guard();
  const path='/panel/connect/mi-tarjeta', s=await requireSession(path), c=db();
  const id=value(f,'card_id',36), name=value(f,'name',100), title=value(f,'job_title',100)||null;
  const rawPhone=value(f,'work_phone',40), phone=rawPhone?formatPhone(rawPhone):null;
  const rawEmail=value(f,'work_email',254), workEmail=rawEmail?safeEmail(rawEmail):null;
  if(!c||!s.user.email||!s.user.email_confirmed_at||!validCardId(id)||!name||(rawPhone&&!phone)||(rawEmail&&!workEmail))
    return result(path,'',false,'Revisa nombre, correo y teléfono antes de guardar.','#tarjetas');
  const r=await c.rpc('connect_edit_gratis_member_card',{p_email:s.user.email,p_card:id,p_name:name,p_title:title,p_phone:phone,p_work_email:workEmail});
  if(r.error||r.data!==true) return result(path,'',false,'No se guardó. Verifica que todavía tengas acceso a esa tarjeta.','#tarjetas');
  revalidatePath(path);
  result(path,'',true,'Guardamos tu tarjeta.','#tarjetas');
}
