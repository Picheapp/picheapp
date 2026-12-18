'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { audit, db, getSettings, notify, requireAdmin, requireSession } from '@/lib/auth';
import { canManage } from '@/lib/team';
import { createCheckout, hasStripe } from '@/lib/stripe';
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
  if (fl.size > 4 * 1024 * 1024 || !fl.type.startsWith('image/')) return null;
  const c = db();
  if (!c) return null;
  const ext = (fl.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const path = `${folder}/anuncio-${Date.now().toString(36)}.${ext}`;
  const { error } = await c.storage.from('listing-photos').upload(path, fl, { contentType: fl.type, upsert: true });
  return error ? null : c.storage.from('listing-photos').getPublicUrl(path).data.publicUrl;
}
const fail = (msg: string) => redirect(`${BACK}?error=${encodeURIComponent(msg)}`);

/** El negocio crea una campaña: formato, forma de pago, presupuesto y contenido. Se paga por adelantado. */
export async function createCampaign(f: FormData) {
  const listing = s(f, 'listing_id', 100);
  const se = await guard(listing, BACK);
  const c = db();
  if (!c) fail('No hay conexión con la base de datos.');
  const format = s(f, 'format', 20);
  const mdl = s(f, 'model', 10);
  if (!isFormat(format) || !isModel(mdl)) fail('Escoge dónde sale el anuncio y cómo pagas.');
  const st = await getSettings();
  if (offFormats(st.ad_off).has(format)) fail('Ese formato no está disponible ahora.');
  const headline = s(f, 'headline', 80);
  if (!headline) fail('Escribe el título del anuncio.');
  const prices = parsePrices(st.ad_prices, st.ad_price_day);
  const rate = prices[format as keyof typeof prices][mdl as keyof (typeof prices)['hero']];
  const daysIn = Math.max(1, Math.min(60, Math.floor(Number(f.get('days')) || 7)));
  const budgetIn = Math.max(MIN_BUDGET, Math.min(5000, Math.round((Number(f.get('budget')) || MIN_BUDGET) * 100) / 100));
  const est = estimate(mdl as never, rate, budgetIn, daysIn);
  const budget = est.amount;
  // En pago por resultado, la campaña corre hasta que se acabe el presupuesto o hasta 30 días.
  const days = mdl === 'day' ? daysIn : Math.max(7, Math.min(60, daysIn));
  const cta = mdl === 'wa' ? 'whatsapp' : mdl === 'lead' ? 'lead' : ['visit', 'whatsapp', 'lead'].includes(s(f, 'cta', 10)) ? s(f, 'cta', 10) : 'visit';
  const image = await upload(f.get('imagen'), se.user.id);
  const row = {
    listing_id: listing,
    owner_id: se.user.id,
    placement: format === 'search' ? 'search' : 'home',
    headline,
    keywords: s(f, 'keywords', 200).toLowerCase() || null,
    days,
    budget,
    image_url: image,
    format,
    model: mdl,
    rate,
    cta,
    sub: s(f, 'sub', 120) || null,
  };
  let { data: ad, error } = await c!.from('ad_campaigns').insert(row).select('id').single();
  // Antes de activar los anuncios nuevos, el inicio y la búsqueda por día siguen funcionando como antes.
  if (error && /column|schema/i.test(error.message) && (format === 'home' || format === 'search') && mdl === 'day') {
    const { format: _f, model: _m, rate: _r, cta: _c, sub: _s, ...legacy } = row;
    void _f; void _m; void _r; void _c; void _s;
    ({ data: ad, error } = await c!.from('ad_campaigns').insert(legacy).select('id').single());
  }
  if (error || !ad) fail(/column|schema/i.test(error?.message || '') ? 'Falta activar los anuncios nuevos. Pídele al admin que toque Activar en Admin > Anuncios.' : 'No se pudo crear la campaña.');
  const label = `${fmt(format).name} · ${modelOf(mdl).name}`;
  const { data: pay } = await c!
    .from('payments')
    .insert({ user_id: se.user.id, kind: 'ad', ref: ad!.id, amount: budget, provider: hasStripe() ? 'stripe' : 'manual' })
    .select('id')
    .single();
  if (pay && hasStripe()) {
    const url = await createCheckout({ name: `Anuncio Pichea: ${label}`, amount: budget, paymentId: pay.id as string, email: se.user.email, cancelPath: BACK });
    if (url) redirect(url);
  }
  redirect(`${BACK}?pendiente=1`);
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
