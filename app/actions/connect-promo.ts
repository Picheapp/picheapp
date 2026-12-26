'use server';

import { notFound, redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { audit, db, notify, requireSession, requireSys } from '@/lib/auth';
import { connectEnabled, value } from '@/lib/connect-server';
import { applyPromoSchema, missingSchema, normalizePromo, promoMessages, slugFor, validPromo, type PromoResult } from '@/lib/connect-promo';

import { WHATSAPP_OFFER } from '@/lib/connect-promo-code';

const ownerPage = '/panel/connect', adminPage = '/sistema/connect';
const go = (path: string, key: 'ok' | 'error', msg: string, extra: Record<string, string> = {}) =>
  redirect(path + '?' + new URLSearchParams({ ...extra, [key]: msg }).toString() + (key === 'error' && path === ownerPage ? '#codigo' : ''));

type Rpc = { data: unknown; error: { code?: string; message?: string } | null };

// El dueño escribe el código (o llega con ?cupon=) y Connect se activa para su negocio al momento.
export async function redeemConnectPromo(f: FormData) {
  if (!connectEnabled()) notFound();
  const code = normalizePromo(value(f, 'code', 60)), listing = value(f, 'listing_id', 120);
  const s = await requireSession(ownerPage + (code ? '?cupon=' + encodeURIComponent(code) : '') + '#codigo');
  const keep = { ...(listing ? { listing } : {}), ...(code ? { cupon: code } : {}) };
  if (!validPromo(code)) return go(ownerPage, 'error', 'Escribe tu código. Ejemplo: GRATIS2027.', keep);
  if (code === WHATSAPP_OFFER) redirect('/tarjeta-digital?cupon=' + WHATSAPP_OFFER + '#inscribirme');
  const c = db();
  if (!c || !listing) return go(ownerPage, 'error', promoMessages.error, keep);
  const { data: owned } = await c.from('listings').select('id,name').eq('id', listing).eq('owner_id', s.user.id).maybeSingle();
  if (!owned) return go(ownerPage, 'error', promoMessages.not_owner, keep);
  const args = { p_code: code, p_listing_id: listing, p_actor: s.user.id, p_slug: slugFor(String((owned as { name: string }).name)) };
  let r = (await c.rpc('connect_redeem_promo', args)) as unknown as Rpc;
  // La primera vez en producción se crean las tablas de códigos (con GRATIS2027) y se intenta de nuevo.
  if (missingSchema(r.error) && process.env.VERCEL_ENV === 'production' && !(await applyPromoSchema())) {
    await new Promise(ok => setTimeout(ok, 1500));
    r = (await c.rpc('connect_redeem_promo', args)) as unknown as Rpc;
  }
  const result = (r.error ? 'error' : String(r.data)) as PromoResult;
  if (result !== 'ok') {
    if (result === 'error') console.error('[connect-promo]', r.error?.code, r.error?.message);
    return go(ownerPage, 'error', promoMessages[result] ?? promoMessages.error, keep);
  }
  await audit(s.user.email, 'connect.promo.redeem', listing + ' · ' + code);
  const { data: admins } = await c.from('profiles').select('id').in('role', ['admin', 'sysadmin']);
  await Promise.allSettled(((admins ?? []) as { id: string }[]).map(a => notify(a.id, 'Tarjeta digital activada con el código ' + code + ': ' + (owned as { name: string }).name, adminPage + '?listing=' + encodeURIComponent(listing))));
  revalidatePath(ownerPage);
  go(ownerPage, 'ok', '¡Listo! Tu tarjeta digital está activa y gratis por 1 año. Crea tu primera tarjeta abajo.', { listing, new: '1' });
}

// Super admin: crear o cambiar un código (activo, tarjetas, vencimiento, usos).
export async function saveConnectPromo(f: FormData) {
  if (!connectEnabled()) notFound();
  const s = await requireSys(), c = db();
  const code = normalizePromo(value(f, 'code', 60)), label = value(f, 'label', 80), active = value(f, 'active', 3) === 'yes';
  const cards = Number(value(f, 'max_active_cards', 5)), days = Number(value(f, 'free_days', 5) || '365'), usesRaw = value(f, 'max_uses', 7), until = value(f, 'expires_on', 10);
  if (code === WHATSAPP_OFFER) return go(adminPage, 'error', 'Aprueba GRATIS2027 desde Activación manual por negocio.');
  const maxUses = usesRaw ? Number(usesRaw) : null;
  if (!c || !validPromo(code) || !Number.isInteger(cards) || cards < 1 || cards > 1000 || !Number.isInteger(days) || days < 1 || days > 3650 || (maxUses !== null && (!Number.isInteger(maxUses) || maxUses < 1)) || (until && !/^\d{4}-\d{2}-\d{2}$/.test(until)))
    return go(adminPage, 'error', 'Revisa el código (3 a 32 letras o números), las tarjetas, los días gratis, los usos y la fecha.');
  // La fecha es el último día válido, hasta las 11:59 PM de Puerto Rico.
  const expires = until ? new Date(Date.parse(until + 'T23:59:59-04:00')).toISOString() : null;
  const { error } = await c.from('connect_promo_codes').upsert({ code, label, active, max_active_cards: cards, free_days: days, max_uses: maxUses, expires_at: expires }, { onConflict: 'code' });
  if (error) return go(adminPage, 'error', missingSchema(error) ? 'Primero crea las tablas de códigos con el botón de abajo.' : 'No se guardó el código.');
  await audit(s.user.email, 'connect.promo.save', code + (active ? ' activo' : ' apagado'));
  revalidatePath(adminPage);
  go(adminPage, 'ok', 'Código ' + code + (active ? ' guardado y activo.' : ' guardado y apagado.'));
}

export async function setConnectPromoActive(f: FormData) {
  if (!connectEnabled()) notFound();
  const s = await requireSys(), c = db(), code = normalizePromo(value(f, 'code', 60)), active = value(f, 'active', 3) === 'yes';
  if (code === WHATSAPP_OFFER) return go(adminPage, 'error', 'GRATIS2027 requiere aprobación por negocio.');
  if (!c || !validPromo(code)) return go(adminPage, 'error', 'Código no válido.');
  const { error } = await c.from('connect_promo_codes').update({ active }).eq('code', code);
  if (error) return go(adminPage, 'error', 'No se cambió el código.');
  await audit(s.user.email, active ? 'connect.promo.on' : 'connect.promo.off', code);
  revalidatePath(adminPage);
  go(adminPage, 'ok', 'Código ' + code + (active ? ' encendido.' : ' apagado. Ya no activa tarjetas nuevas.'));
}

export async function activatePromoSchema() {
  if (!connectEnabled()) notFound();
  const s = await requireSys();
  const err = await applyPromoSchema();
  if (err) return go(adminPage, 'error', err.slice(0, 160));
  await audit(s.user.email, 'connect.promo.schema');
  revalidatePath(adminPage);
  go(adminPage, 'ok', 'Tablas de códigos listas. GRATIS2027 requiere aprobación por negocio.');
}

