'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { audit, db, notify, requireSys } from '@/lib/auth';
import { formatPhone } from '@/lib/connect-card';
import { safeEmail, validCardId, validSlug, value } from '@/lib/connect-server';
import { normalizePromo, WHATSAPP_OFFER } from '@/lib/connect-promo-code';

export type LeadState = { ok: boolean; message: string; values?: Record<string, string>; activate?: string } | null;

export async function requestCard(_: LeadState, f: FormData): Promise<LeadState> {
  const thanks: LeadState = { ok: true, message: 'Recibimos tu solicitud. Te escribimos por WhatsApp o te llamamos para activar tu tarjeta.' };
  if (value(f, 'website', 200)) return thanks; // campo escondido: solo lo llenan los bots
  const name = value(f, 'name'), business = value(f, 'business', 120), rawPhone = value(f, 'phone', 40), rawEmail = value(f, 'email', 254), plan = value(f, 'plan', 60);
  const coupon = normalizePromo(value(f,'coupon',64));
  const fail = (message: string): LeadState => ({ ok: false, message, values: { name, business, phone: rawPhone, email: rawEmail, plan } });
  const phone = formatPhone(rawPhone), email = rawEmail ? safeEmail(rawEmail) : null;
  if (coupon && !/^[A-Z0-9_-]{3,32}$/.test(coupon)) return fail('Usa de 3 a 32 letras, números o guiones en tu código.');
  if (!name || !business) return fail('Escribe tu nombre y el de tu negocio.');
  if (!phone) return fail('Revisa el teléfono. Ejemplo: 787-555-0102.');
  if (rawEmail && !email) return fail('Revisa el email.');
  const c = db(), retry = 'No pudimos guardar tu solicitud. Escríbenos por WhatsApp y te ayudamos.';
  if (!c) return fail(retry);
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const again = await c.from('connect_leads').select('id').eq('phone', phone).gte('created_at', since).limit(1);
  if (again.error) return fail(retry);
  if (again.data.length) return fail('Ya recibimos una solicitud con este teléfono hoy. Para cambiar el plan o añadir un código, escríbenos por WhatsApp.'); // el mismo teléfono en un día no crea otra solicitud ni otro aviso
  const { error } = await c.from('connect_leads').insert({ name, business, phone, email, plan: validSlug(plan) ? plan : null, source: [coupon && 'Código por verificar '+coupon,value(f,'source',120)].filter(Boolean).join(' · ').slice(0,120) || null });
  if (error) return fail(retry);
  const { data } = await c.from('profiles').select('id').in('role', ['admin', 'sysadmin']);
  await Promise.allSettled(((data ?? []) as { id: string }[]).map(a => notify(a.id, 'Nueva solicitud de tarjeta digital: ' + business, '/sistema/connect')));
  if (coupon === WHATSAPP_OFFER) {
    return { ok:true, message:'Recibimos tu solicitud con GRATIS2027. Te contactaremos por WhatsApp para confirmar que aplica. No se activó un plan ni se hizo ningún cobro.' };
  }
  if (coupon) {
    // Un código que activa la tarjeta solo (como GRATIS2027) se usa desde la cuenta del dueño, al momento.
    const promo = await c.from('connect_promo_codes').select('code,active,expires_at').eq('code', coupon).maybeSingle();
    const p = promo.data as { active: boolean; expires_at: string | null } | null;
    if (p?.active && (!p.expires_at || Date.parse(p.expires_at) > Date.now()))
      return { ok: true, message: 'Tu código ' + coupon + ' es válido. Entra a tu cuenta de Pichea y tu tarjeta digital se activa al momento, gratis por 1 año.', activate: '/panel/connect?cupon=' + encodeURIComponent(coupon) + '#codigo' };
    return {ok:true,message:'Recibimos tu solicitud con el código '+coupon+'. Te contactaremos para confirmar si aplica.'};
  }
  return thanks;
}

export async function setLeadHandled(f: FormData) {
  const s = await requireSys(), id = value(f, 'id', 36), c = db();
  if (c && validCardId(id)) {
    await c.from('connect_leads').update({ handled: value(f, 'handled', 3) === 'yes' }).eq('id', id);
    await audit(s.user.email, 'connect.lead.handled', id);
  }
  revalidatePath('/sistema/connect');
  redirect('/sistema/connect#solicitudes');
}
