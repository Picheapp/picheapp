'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { audit, db, getSettings, notify, requireAdmin, requireSession } from '@/lib/auth';
import { canManage } from '@/lib/team';
import { adSandboxAvailable, createAdTestCheckout } from '@/lib/adCheckoutTest';
import { adsReady } from '@/lib/ads';
import { activateAd } from '@/lib/payments';
import { FORMAT_KEYS, MIN_BUDGET, MODEL_KEYS, estimate, exhausted, fmt, isFormat, isModel, model as modelOf, offFormats, parsePrices } from '@/lib/adFormats';

const BACK = '/panel/anuncios';

function s(f: FormData, k: string, max = 500) {
  return String(f.get(k) ?? '').trim().slice(0, max);
}
async function guard(listingId: string, next: string) {
  const se = await requireSession(next);
  if (!listingId || !(await canManage(listingId, se))) redirect('/panel');
  return se;
}
async function upload(file: FormDataEntryValue | null, folder: string) {
  if (!file || typeof file !== 'object' || (file as File).size === 0) return null;
  const fl = file as File;
  const safeTypes: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif', 'image/gif': 'gif' };
  if (fl.size > 4 * 1024 * 1024 || !Object.hasOwn(safeTypes, fl.type)) return null;
  const c = db();
  if (!c) return null;
  const ext = safeTypes[fl.type];
  const path = `${folder}/anuncio-${Date.now().toString(36)}.${ext}`;
  const { error } = await c.storage.from('listing-photos').upload(path, fl, { contentType: fl.type, upsert: true });
  return error ? null : c.storage.from('listing-photos').getPublicUrl(path).data.publicUrl;
}
const fail = (msg: string) => redirect(`${BACK}?error=${encodeURIComponent(msg)}`);

async function quoteCampaign(f: FormData, back: string) {
  const reject = (msg: string): never => redirect(`${back}?error=${encodeURIComponent(msg)}`);
  const format = s(f, 'format', 20);
  const mdl = s(f, 'model', 10);
  if (!isFormat(format) || !isModel(mdl)) return reject('Escoge un formato y una modalidad válidos.');
  const [st, ready] = await Promise.all([getSettings(), adsReady()]);
  if (offFormats(st.ad_off).has(format)) return reject('Ese formato no está disponible.');
  if (!ready && ((format !== 'home' && format !== 'search') || mdl !== 'day')) return reject('Ese formato o modalidad todavía no está habilitado.');
  const headline = s(f, 'headline', 80);
  if (!headline) return reject('Escribe el título del anuncio.');
  const rate = parsePrices(st.ad_prices, st.ad_price_day)[format][mdl];
  const daysIn = Number(f.get('days'));
  const budgetIn = Number(f.get('budget'));
  const days = Number.isFinite(daysIn) && daysIn >= 1 ? Math.min(60, Math.floor(daysIn)) : 7;
  const proposed = Number.isFinite(budgetIn) ? Math.max(MIN_BUDGET, Math.min(1000, Math.round(budgetIn * 100) / 100)) : MIN_BUDGET;
  const budget = estimate(mdl, rate, proposed, days).amount;
  if (!Number.isFinite(budget) || budget <= 0) return reject('El precio de este formato no está disponible.');
  const requestedCta = s(f, 'cta', 10);
  const cta = mdl === 'wa' ? 'whatsapp' : mdl === 'lead' ? 'lead' : ['visit', 'whatsapp', 'lead'].includes(requestedCta) ? requestedCta : 'visit';
  return { ready, format, model: mdl, rate, days, budget, headline, cta, sub: s(f, 'sub', 120) || null, keywords: s(f, 'keywords', 200).toLowerCase() || null };
}

/** Compra simulada: deliberadamente no guarda campaña, pago ni imagen. */
export async function createCampaign(f: FormData) {
  const listing = s(f, 'listing_id', 100);
  const se = await guard(listing, BACK);
  if (!adSandboxAvailable()) fail('El pago de prueba no está configurado. No se hizo ningún cargo.');
  const plan = await quoteCampaign(f, BACK);
  const label = `${fmt(plan.format).name} · ${modelOf(plan.model).name}`;
  const url = await createAdTestCheckout(label, plan.budget, se.user.id);
  if (!url) return fail('No se pudo abrir el pago de prueba. No se hizo ningún cargo.');
  redirect(url);
}

/** Un administrador prepara una campaña pendiente para el dueño real del negocio. */
export async function createManualCampaign(f: FormData) {
  const back = '/admin/anuncios';
  const se = await requireAdmin(back);
  const c = db();
  const reject = (msg: string): never => redirect(`${back}?error=${encodeURIComponent(msg)}`);
  if (!c) return reject('No hay conexión con la base de datos.');
  const listing = s(f, 'listing_id', 100);
  if (!listing) return reject('Escoge el negocio de tu cliente.');
  const { data: owned } = await c.from('listings').select('id,owner_id').eq('id', listing).maybeSingle();
  if (!owned?.owner_id) return reject('El negocio no tiene un cliente asignado.');
  const { data: client } = await c.from('profiles').select('id,banned').eq('id', owned.owner_id).maybeSingle();
  if (!client || client.banned) return reject('No se encontró un cliente habilitado para ese negocio.');
  const { ready, format, model, rate, cta, sub, ...plan } = await quoteCampaign(f, back);
  const image = await upload(f.get('imagen'), client.id);
  const legacy = { ...plan, listing_id: owned.id, owner_id: client.id,
    placement: format === 'search' ? 'search' : 'home', status: 'pending', image_url: image };
  const row = ready ? { ...legacy, format, model, rate, cta, sub } : legacy;
  const { data: draft, error } = await c.from('ad_campaigns').insert(row).select('id').single();
  if (!draft || error) return reject('No se pudo guardar la campaña pendiente.');
  await audit(se.user.email, 'ad.manual_draft', draft.id as string);
  revalidatePath(back);
  revalidatePath(BACK);
  redirect(`${back}?ok=borrador`);
}

/** El negocio pausa, sigue o termina una campaña suya. */
export async function campaignOwnerAction(f: FormData) {
  const c = db();
  if (!c) return;
  const id = s(f, 'id', 60);
  const action = s(f, 'action', 20);
  const { data: ad } = await c.from('ad_campaigns').select('listing_id,status').eq('id', id).maybeSingle();
  if (!ad) return;
  await guard(ad.listing_id as string, BACK);
  if (action === 'end' && ['active', 'pending'].includes(ad.status as string)) await c.from('ad_campaigns').update({ status: 'ended' }).eq('id', id);
  revalidatePath(BACK);
  revalidatePath('/');
}

/** El admin aprueba (con o sin pago), rechaza o termina. */
export async function campaignAdminAction(f: FormData) {
  const se = await requireAdmin('/admin/anuncios');
  const c = db();
  if (!c) return;
  const id = s(f, 'id', 60);
  const action = s(f, 'action', 20);
  const { data: ad } = await c.from('ad_campaigns').select('owner_id,headline').eq('id', id).maybeSingle();
  if (!ad) return;
  if (action === 'approve') await activateAd(id);
  else if (action === 'reject') {
    await c.from('ad_campaigns').update({ status: 'rejected' }).eq('id', id);
    await notify(ad.owner_id as string, `Tu anuncio "${ad.headline}" no fue aprobado`, BACK);
  } else if (action === 'end') await c.from('ad_campaigns').update({ status: 'ended' }).eq('id', id);
  await audit(se.user.email, `ad.${action}`, id);
  revalidatePath('/admin/anuncios');
  revalidatePath('/');
}

/** El admin guarda los precios por formato y forma de pago, y qué formatos están a la venta. */
export async function saveAdPrices(f: FormData) {
  const se = await requireAdmin('/admin/anuncios');
  const c = db();
  if (!c) redirect('/admin/anuncios?error=db');
  const st = await getSettings();
  const cur = parsePrices(st.ad_prices, st.ad_price_day);
  for (const fk of FORMAT_KEYS)
    for (const mk of MODEL_KEYS) {
      const v = Number(String(f.get(`p_${fk}_${mk}`) ?? '').replace(/[^0-9.]/g, ''));
      if (Number.isFinite(v) && v > 0 && v < 10000) cur[fk][mk] = Math.round(v * 100) / 100;
    }
  const off = FORMAT_KEYS.filter((k) => f.get(`on_${k}`) !== 'on');
  await c!.from('settings').upsert([
    { key: 'ad_prices', value: JSON.stringify(cur) },
    { key: 'ad_off', value: off.join(',') },
    { key: 'ad_price_day', value: String(cur.home.day) },
  ]);
  await audit(se.user.email, 'ad.prices');
  revalidatePath('/admin/anuncios');
  revalidatePath(BACK);
  redirect('/admin/anuncios?ok=precios');
}

/** Una persona deja sus datos en un anuncio de pago por cliente. */
export async function submitAdLead(f: FormData) {
  const id = s(f, 'id', 60);
  const back = `/anuncio/${id}`;
  if (s(f, 'website', 50)) redirect(`${back}?ok=1`); // trampa para bots
  const name = s(f, 'name', 80);
  const phone = s(f, 'phone', 30);
  const digits = phone.replace(/\D/g, '');
  if (!name || digits.length < 7) redirect(`${back}?error=datos`);
  const c = db();
  if (!c) redirect(`${back}?error=db`);
  const { data: ad } = await c!.from('ad_campaigns').select('id,listing_id,owner_id,headline,status,leads').eq('id', id).maybeSingle();
  if (!ad) redirect('/');
  // Un mismo teléfono cuenta una sola vez por campaña.
  const { data: dup } = await c!.from('ad_leads').select('id').eq('campaign_id', id).eq('phone', digits).limit(1);
  if (!dup?.length) {
    const { error } = await c!.from('ad_leads').insert({ campaign_id: id, listing_id: ad!.listing_id, name, phone: digits, email: s(f, 'email', 120) || null, message: s(f, 'message', 500) || null });
    if (error) redirect(`${back}?error=db`);
    if (ad!.status === 'active') {
      const { data: full } = await c!.from('ad_campaigns').select('budget,views,clicks,model,rate,wa_clicks,leads').eq('id', id).maybeSingle();
      const leads = (Number(ad!.leads) || 0) + 1;
      const patch: Record<string, unknown> = { leads };
      if (full && exhausted({ ...(full as { budget: number; views: number; clicks: number }), leads })) patch.status = 'ended';
      await c!.from('ad_campaigns').update(patch).eq('id', id);
    }
    await notify(ad!.owner_id as string, `Nuevo cliente de tu anuncio "${ad!.headline}": ${name}`, `${BACK}?tab=clientes`);
  }
  redirect(`${back}?ok=1`);
}
