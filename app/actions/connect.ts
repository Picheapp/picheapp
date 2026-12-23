'use server';

import { notFound, redirect } from 'next/navigation';
import { audit, db, requireSession, requireSys } from '@/lib/auth';
import { createConnectSubscriptionTest, connectStripeTestConfig } from '@/lib/connect-checkout-test';
import { cleanLink } from '@/lib/connect-card';
import { LOGO_MAX, PHOTO_MAX, cleanColor } from '@/lib/connect-brand';
import { readBrand, removeBrandImages, storeBrandImage } from '@/lib/connect-brand-server';
import { connectEnabled, draftFromForm, validCardId, validSlug, value } from '@/lib/connect-server';

const ownerPage='/panel/connect', adminPage='/sistema/connect';
const error = (page:string, msg:string) => redirect(page+'?error='+encodeURIComponent(msg));
const done = (page:string, msg:string) => redirect(page+'?ok='+encodeURIComponent(msg));
function guard(){if(!connectEnabled()) notFound();}

export async function saveConnectCard(f:FormData) {
  guard();
  const s=await requireSession(ownerPage);
  const c=db(), listing=value(f,'listing_id',120), id=value(f,'id',36), draft=draftFromForm(f);
  if(!c || !listing || !draft || (id&&!validCardId(id))) return error(ownerPage,'Revisa el nombre, el enlace y los datos de contacto.');
  const r=await c.rpc('connect_save_draft',{p_listing_id:listing,p_card_id:id||null,p_actor:s.user.id,p_data:draft});
  if(r.error||!r.data) return error(ownerPage,'No se guardó. Verifica que el negocio tenga Connect activo y que el enlace no esté repetido.');
  done(ownerPage,'Tarjeta guardada como borrador. Publícala cuando esté lista.');
}

export async function setConnectVisibility(f:FormData) {
  guard();
  const s=await requireSession(ownerPage);
  const c=db(), listing=value(f,'listing_id',120), id=value(f,'id',36), publish=value(f,'visibility',10);
  if(!c||!listing||!validCardId(id)||!['public','private'].includes(publish)) return error(ownerPage,'No se pudo actualizar la tarjeta.');
  const r=await c.rpc('connect_set_visibility',{p_listing_id:listing,p_card_id:id,p_actor:s.user.id,p_publish:publish==='public'});
  if(r.error||r.data!==true) return error(ownerPage,'No se actualizó. Verifica el estado de tu listing y los cupos del plan.');
  done(ownerPage,publish==='public'?'Tarjeta publicada.':'Tarjeta desactivada.');
}

export async function configureConnectPilot(f:FormData) {
  guard();
  const s=await requireSys();
  const c=db(), listing=value(f,'listing_id',120), slug=value(f,'slug',60), enabled=value(f,'enabled',6)==='yes';
  const seats=Number(value(f,'max_active_cards',7));
  if(!c||!listing||!validSlug(slug)||slug==='c'||!Number.isInteger(seats)||seats<1||seats>1000) return error(adminPage,'Revisa el listing, el acceso y el límite de tarjetas.');
  const r=await c.rpc('connect_configure_pilot',{p_listing_id:listing,p_slug:slug,p_limit:seats,p_enabled:enabled});
  if(r.error||r.data!==true) return error(adminPage,'No se guardó. Verifica el listing, el cupo y que el enlace no esté repetido.');
  await audit(s.user.email,'connect.pilot.configure',listing);
  done(adminPage,'Acceso de Connect actualizado. No hubo cobros.');
}

// Permiso de marca propia, para los negocios que pagan Connect.
export async function setConnectBrandAccess(f:FormData) {
  guard();
  const s=await requireSys();
  const c=db(), listing=value(f,'listing_id',120), allowed=value(f,'allowed',5)==='yes';
  if(!c||!listing) return error(adminPage,'Escribe el ID del listing.');
  const r=await c.rpc('connect_set_brand_access',{p_listing_id:listing,p_allowed:allowed});
  if(r.error||r.data!==true) return error(adminPage,'No se guardó. El negocio necesita tener Connect configurado primero.');
  await audit(s.user.email,allowed?'connect.brand.allow':'connect.brand.remove',listing);
  done(adminPage,allowed?'Marca propia activada. El dueño ya puede poner su logo y color.':'Marca propia quitada. Sus tarjetas vuelven al diseño básico.');
}

export async function saveConnectBrand(f:FormData) {
  guard();
  const s=await requireSession(ownerPage);
  const c=db(), listing=value(f,'listing_id',120), color=cleanColor(value(f,'color',7)), mode=value(f,'strip_mode',5);
  const page=(kind:'ok'|'error',msg:string)=>redirect(ownerPage+'?listing='+encodeURIComponent(listing)+'&'+kind+'='+encodeURIComponent(msg));
  if(!c||!listing||!color||!['logo','photo'].includes(mode)) return page('error','Escoge un color y una franja.');
  // El permiso se revisa antes de subir archivos y otra vez al guardar, dentro de la base de datos.
  const own=await c.from('listings').select('id').eq('id',listing).eq('owner_id',s.user.id).maybeSingle();
  const before=own.data?await readBrand(listing):null;
  if(!before?.allowed) return page('error','La marca propia no está activa para este negocio.');
  const [logo,photo]=await Promise.all([storeBrandImage(f.get('logo'),listing,LOGO_MAX),storeBrandImage(f.get('photo'),listing,PHOTO_MAX)]);
  const fresh=[logo,photo].filter((p):p is string=>typeof p==='string');
  const problem=logo===false||photo===false?'No se pudo guardar una imagen. Usa PNG o JPG.':!(logo||before.logo_path)?'Sube tu logo primero.':mode==='photo'&&!(photo||before.photo_path)?'Sube una foto o escoge la franja con logo.':null;
  if(problem) { await removeBrandImages(fresh); return page('error',problem); }
  const r=await c.rpc('connect_save_brand',{p_listing_id:listing,p_actor:s.user.id,p_data:{color,logo_bg:cleanColor(value(f,'logo_bg',7)),strip_mode:mode,...(logo?{logo_path:logo}:{}),...(photo?{photo_path:photo}:{})}});
  if(r.error||r.data!==true) { await removeBrandImages(fresh); return page('error','No se guardó el diseño. Verifica que Connect siga activo.'); }
  await removeBrandImages([logo?before.logo_path:null,photo?before.photo_path:null]);
  page('ok','Diseño guardado. Ya sale en las tarjetas de tu equipo.');
}

export async function saveConnectBooking(f:FormData) {
  guard();
  const s=await requireSession(ownerPage);
  const c=db(), listing=value(f,'listing_id',120), es=value(f,'label_es',30), en=value(f,'label_en',30)||es, link=value(f,'href',1024), href=link?cleanLink(link):null;
  const page=(kind:'ok'|'error',msg:string)=>redirect(ownerPage+'?listing='+encodeURIComponent(listing)+'&'+kind+'='+encodeURIComponent(msg));
  if(!c||!listing||!es) return page('error','Escribe el texto del botón.');
  if(link&&!href) return page('error','El enlace tiene que empezar con https://');
  const enabled=value(f,'enabled',3)==='yes';
  const r=await c.rpc('connect_save_booking',{p_listing_id:listing,p_actor:s.user.id,p_data:{enabled,label_es:es,label_en:en,href}});
  if(r.error||r.data!==true) return page('error','No se guardó el botón. Verifica que Connect siga activo.');
  page('ok',enabled?'Botón guardado. Ya sale en las tarjetas de tu equipo.':'Botón guardado, pero está apagado.');
}

export async function updateConnectPlan(f:FormData) {
  guard();
  const s=await requireSys();
  const c=db(), slug=value(f,'slug',60), label=value(f,'label',60), visible=value(f,'visible',5)==='yes';
  const raw=value(f,'monthly_dollars',16);
  const seats=Number(value(f,'max_active_cards',7));
  const cents=raw&&/^\d+(\.\d{1,2})?$/.test(raw)?Math.round(Number(raw)*100):null;
  if(!c||!validSlug(slug)||!label||(slug!=='enterprise'&&(!Number.isInteger(seats)||seats<1||seats>1000||cents===null||cents<100||cents>1000000))) return error(adminPage,'Revisa nombre, cupos y precio.');
  const r=await c.from('connect_plans').update({label,visible,max_active_cards:slug==='enterprise'?null:seats,monthly_cents:slug==='enterprise'?null:cents}).eq('slug',slug).select('slug').maybeSingle();
  if(r.error||!r.data) return error(adminPage,'No se guardó el plan.');
  await audit(s.user.email,'connect.catalog.configure',slug);
  done(adminPage,'Cambios guardados. No se modificaron suscripciones existentes.');
}

export async function startConnectSubscriptionTest(f:FormData) {
  guard();
  if(!connectStripeTestConfig()) notFound();
  const s=await requireSession(ownerPage);
  const c=db(), listing=value(f,'listing_id',120), plan=value(f,'plan',60);
  if(!c||!listing||!validSlug(plan)) return error(ownerPage,'Escoge un negocio y un plan válidos.');
  const [owned,catalog]=await Promise.all([
   c.from('listings').select('id').eq('id',listing).eq('owner_id',s.user.id).eq('status','approved').maybeSingle(),
   c.from('connect_plans').select('slug,label,monthly_cents').eq('slug',plan).eq('visible',true).maybeSingle()
  ]);
  if(!owned.data||!catalog.data||catalog.data.monthly_cents===null) return error(ownerPage,'El listing o el plan no está disponible para la prueba.');
  const url=await createConnectSubscriptionTest({...catalog.data,listing_id:owned.data.id,owner_id:s.user.id});
  if(!url) return error(ownerPage,'No se pudo abrir el checkout de prueba.');
  redirect(url);
}
