'use server';

import { notFound, redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db, requireSys } from '@/lib/auth';
import { connectEnabled, draftFromForm, validCardId, value } from '@/lib/connect-server';

const route = '/sistema/connect/tarjetas';

export async function saveConnectCardAsAdmin(form: FormData) {
  if (!connectEnabled()) notFound();
  const actor = await requireSys();
  const c = db(), listing = value(form,'listing_id',120), id = value(form,'id',36);
  const params = new URLSearchParams();
  if (listing) params.set('listing',listing);
  if (id && validCardId(id)) params.set('editar',id);
  else if (!id && listing) params.set('nueva','1');
  const finish = (kind:'ok'|'error',message:string) => {
    params.set(kind,message);
    redirect(route+'?'+params.toString()+'#editor');
  };
  const draft = draftFromForm(form);
  if (!c || !listing || !draft || (id && !validCardId(id)) || form.get('confirmed') !== 'yes') {
    return finish('error','Verifica los datos y confirma que tienes autorización del negocio.');
  }
  const {name,slug,job_title,department,work_email,work_phone,work_whatsapp}=draft;
  const result=await c.rpc('connect_admin_save_card',{
    p_actor:actor.user.id, p_listing_id:listing, p_card_id:id||null,
    p_data:{name,slug,job_title,department,work_email,work_phone,work_whatsapp},
  });
  if (result.error?.code === 'PGRST202') return finish('error','La edición administrativa todavía no está habilitada en este entorno.');
  if (result.error?.code === '23505') return finish('error','Ya hay otra tarjeta con ese enlace para este negocio.');
  if (result.error || !result.data) return finish('error','No se guardó. Verifica la cuenta de Connect y el dueño del negocio.');
  params.delete('nueva');
  params.set('editar',String(result.data));
  revalidatePath(route);
  revalidatePath('/panel/connect');
  finish('ok',id?'Cambios guardados y registrados.':'Borrador creado y registrado. No se publicó ni se hizo ningún cobro.');
}
