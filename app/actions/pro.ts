'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { audit, code, db, getSettings, notify, requireAdmin, requireSession } from '@/lib/auth';
import { canManage } from '@/lib/team';
import { createCheckout, hasStripe } from '@/lib/stripe';
import { activateAd } from '@/lib/payments';

function s(f: FormData, k: string, max = 500) {
  return String(f.get(k) ?? '').trim().slice(0, max);
}
function num(f: FormData, k: string) {
  const v = Number(String(f.get(k) ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null;
}
function must<T>(v: T | null | undefined): T {
  if (!v) redirect('/panel?error=db');
  return v;
}
async function guard(listingId: string, next: string) {
  const se = await requireSession(next);
  if (!(await canManage(listingId, se))) redirect('/panel');
  return se;
}
async function upload(file: FormDataEntryValue | null, folder: string, name: string) {
  if (!file || typeof file !== 'object' || (file as File).size === 0) return null;
  const fl = file as File;
  if (fl.size > 4 * 1024 * 1024 || !fl.type.startsWith('image/')) return null;
  const c = db();
  if (!c) return null;
  const ext = (fl.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const path = `${folder}/${name}-${Date.now().toString(36)}.${ext}`;
  const { error } = await c.storage.from('listing-photos').upload(path, fl, { contentType: fl.type, upsert: true });
  return error ? null : c.storage.from('listing-photos').getPublicUrl(path).data.publicUrl;
}

/* ---------------- Equipo (co-administradores) ---------------- */

export async function addTeamMember(f: FormData) {
  const listing = s(f, 'listing_id', 100);
  const se = await guard(listing, '/panel/equipo');
  const c = must(db());
  const email = s(f, 'email', 120).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) redirect('/panel/equipo?error=email');
  const { data: p } = await c.from('profiles').select('id').ilike('email', email).maybeSingle();
  await c.from('listing_team').upsert({ listing_id: listing, email, user_id: p?.id ?? null, added_by: se.user.id }, { onConflict: 'listing_id,email' });
  if (p?.id) await notify(p.id as string, 'Te añadieron al equipo de un negocio en Pichea', '/panel');
  await audit(se.user.email, 'team.add', `${listing}:${email}`);
  revalidatePath('/panel/equipo');
  redirect('/panel/equipo?ok=1');
}

export async function removeTeamMember(f: FormData) {
  const listing = s(f, 'listing_id', 100);
  const se = await guard(listing, '/panel/equipo');
  const c = must(db());
  await c.from('listing_team').delete().eq('listing_id', listing).eq('email', s(f, 'email', 120).toLowerCase());
  await audit(se.user.email, 'team.remove', listing);
  revalidatePath('/panel/equipo');
}

/* ---------------- Recursos (empleados, salas, equipo) ---------------- */

export async function addResource(f: FormData) {
  const listing = s(f, 'listing_id', 100);
  await guard(listing, '/panel/recursos');
  const c = must(db());
  const name = s(f, 'name', 60);
  if (!name) redirect('/panel/recursos?error=nombre');
  const kind = ['persona', 'sala', 'equipo'].includes(s(f, 'kind', 20)) ? s(f, 'kind', 20) : 'persona';
  await c.from('resources').insert({ listing_id: listing, name, kind });
  revalidatePath('/panel/recursos');
  redirect('/panel/recursos?ok=1');
}

export async function resourceAction(f: FormData) {
  const c = must(db());
  const id = s(f, 'id', 60);
  const { data: r } = await c.from('resources').select('listing_id,active').eq('id', id).maybeSingle();
  if (!r) return;
  await guard(r.listing_id as string, '/panel/recursos');
  if (s(f, 'action', 20) === 'delete') await c.from('resources').delete().eq('id', id);
  else await c.from('resources').update({ active: !r.active }).eq('id', id);
  revalidatePath('/panel/recursos');
}

/* ---------------- Tienda (productos) ---------------- */

export async function saveProduct(f: FormData) {
  const listing = s(f, 'listing_id', 100);
  const se = await guard(listing, '/panel/tienda');
  const c = must(db());
  const id = s(f, 'id', 60);
  const name = s(f, 'name', 100);
  const price = num(f, 'price');
  if (!name || price === null) redirect('/panel/tienda?error=datos');
  const stockRaw = s(f, 'stock', 10);
  const photo = await upload(f.get('foto'), se.user.id, 'producto');
  const row: Record<string, unknown> = {
    listing_id: listing,
    name,
    price,
    stock: stockRaw === '' ? null : Math.max(0, Math.floor(Number(stockRaw) || 0)),
    description: s(f, 'description', 1000),
    active: true,
  };
  if (photo) row.photo_url = photo;
  if (id) await c.from('products').update(row).eq('id', id).eq('listing_id', listing);
  else await c.from('products').insert(row);
  revalidatePath('/panel/tienda');
  revalidatePath(`/negocio/${listing}`);
  redirect('/panel/tienda?ok=1');
}

export async function productAction(f: FormData) {
  const c = must(db());
  const id = s(f, 'id', 60);
  const { data: p } = await c.from('products').select('listing_id,active').eq('id', id).maybeSingle();
  if (!p) return;
  await guard(p.listing_id as string, '/panel/tienda');
  if (s(f, 'action', 20) === 'delete') await c.from('products').delete().eq('id', id);
  else await c.from('products').update({ active: !p.active }).eq('id', id);
  revalidatePath('/panel/tienda');
  revalidatePath(`/negocio/${p.listing_id}`);
}

/* ---------------- Pedidos ---------------- */

export async function placeOrder(f: FormData) {
  const listing = s(f, 'listing_id', 100);
  const se = await requireSession(`/negocio/${listing}#tienda`);
  const c = must(db());
  const { data: l } = await c.from('listings').select('owner_id,name').eq('id', listing).maybeSingle();
  if (!l) redirect('/');
  const { data: prods } = await c.from('products').select('id,name,price,stock').eq('listing_id', listing).eq('active', true);
  const items: { id: string; name: string; price: number; qty: number }[] = [];
  for (const p of (prods as { id: string; name: string; price: number; stock: number | null }[]) || []) {
    const qty = Math.max(0, Math.min(50, Math.floor(Number(f.get(`qty_${p.id}`)) || 0)));
    if (!qty) continue;
    if (p.stock !== null && qty > p.stock) redirect(`/negocio/${listing}?error=stock#tienda`);
    items.push({ id: p.id, name: p.name, price: Number(p.price), qty });
  }
  if (!items.length) redirect(`/negocio/${listing}?error=carrito#tienda`);
  const total = Math.round(items.reduce((n, x) => n + x.price * x.qty, 0) * 100) / 100;
  const delivery = s(f, 'delivery', 10) === 'delivery' ? 'delivery' : 'pickup';
  const oc = `O${code(7)}`;
  const { data: order } = await c
    .from('orders')
    .insert({
      code: oc,
      listing_id: listing,
      buyer_id: se.user.id,
      buyer_email: se.user.email,
      buyer_name: s(f, 'name', 80) || se.name,
      buyer_phone: s(f, 'phone', 30) || se.profile.phone,
      items,
      total,
      delivery,
      address: delivery === 'delivery' ? s(f, 'address', 200) : null,
      note: s(f, 'note', 500) || null,
    })
    .select('id')
    .single();
  // descuenta inventario
  for (const it of items) {
    const p = ((prods as { id: string; stock: number | null }[]) || []).find((x) => x.id === it.id);
    if (p && p.stock !== null) await c.from('products').update({ stock: Math.max(0, p.stock - it.qty) }).eq('id', it.id);
  }
  await notify(l.owner_id as string | null, `Nuevo pedido ${oc} de ${se.name} ($${total})`, '/panel/tienda?tab=pedidos');
  if (order && hasStripe()) {
    const { data: pay } = await c
      .from('payments')
      .insert({ user_id: se.user.id, kind: 'order', ref: order.id, amount: total, provider: 'stripe' })
      .select('id')
      .single();
    const url = pay ? await createCheckout({ name: `Pedido ${oc} — ${l.name}`, amount: total, paymentId: pay.id as string, email: se.user.email, cancelPath: `/pedido/${oc}` }) : null;
    if (url) redirect(url);
  }
  redirect(`/pedido/${oc}?nuevo=1`);
}

export async function orderStatus(f: FormData) {
  const c = must(db());
  const id = s(f, 'id', 60);
  const status = s(f, 'status', 20);
  if (!['confirmed', 'ready', 'delivered', 'cancelled'].includes(status)) return;
  const { data: o } = await c.from('orders').select('listing_id,buyer_id,code,items,status').eq('id', id).maybeSingle();
  if (!o) return;
  const se = await requireSession('/panel/tienda?tab=pedidos');
  const isBuyerCancel = o.buyer_id === se.user.id && status === 'cancelled' && o.status === 'pending';
  if (!isBuyerCancel && !(await canManage(o.listing_id as string, se))) return;
  await c.from('orders').update({ status, ...(status === 'delivered' ? { paid: true } : {}) }).eq('id', id);
  // devuelve inventario si se cancela
  if (status === 'cancelled' && o.status !== 'cancelled') {
    for (const it of (o.items as { id: string; qty: number }[]) || []) {
      const { data: p } = await c.from('products').select('stock').eq('id', it.id).maybeSingle();
      if (p && p.stock !== null) await c.from('products').update({ stock: p.stock + it.qty }).eq('id', it.id);
    }
  }
  const TXT: Record<string, string> = { confirmed: 'confirmado', ready: 'listo para recoger/entregar', delivered: 'entregado', cancelled: 'cancelado' };
  if (o.buyer_id && o.buyer_id !== se.user.id) await notify(o.buyer_id as string, `Tu pedido ${o.code} fue ${TXT[status]}`, `/pedido/${o.code}`);
  revalidatePath('/panel/tienda');
  revalidatePath(`/pedido/${o.code}`);
}

/* ---------------- Anuncios (Ads Manager) ---------------- */

export async function createAd(f: FormData) {
  const listing = s(f, 'listing_id', 100);
  const se = await guard(listing, '/panel/anuncios');
  const c = must(db());
  const headline = s(f, 'headline', 80);
  if (!headline) redirect('/panel/anuncios?error=datos');
  const days = Math.max(1, Math.min(60, Math.floor(Number(f.get('days')) || 7)));
  const placement = s(f, 'placement', 10) === 'search' ? 'search' : 'home';
  const st = await getSettings();
  const budget = Math.round(days * (Number(st.ad_price_day) || 3) * 100) / 100;
  const image = await upload(f.get('imagen'), se.user.id, 'anuncio');
  const { data: ad } = await c
    .from('ad_campaigns')
    .insert({ listing_id: listing, owner_id: se.user.id, placement, headline, keywords: s(f, 'keywords', 200).toLowerCase() || null, days, budget, image_url: image })
    .select('id')
    .single();
  if (!ad) redirect('/panel/anuncios?error=datos');
  const { data: pay } = await c
    .from('payments')
    .insert({ user_id: se.user.id, kind: 'ad', ref: ad.id, amount: budget, provider: hasStripe() ? 'stripe' : 'manual' })
    .select('id')
    .single();
  if (pay && hasStripe()) {
    const url = await createCheckout({ name: `Anuncio Pichea (${days} días)`, amount: budget, paymentId: pay.id as string, email: se.user.email, cancelPath: '/panel/anuncios' });
    if (url) redirect(url);
  }
  redirect('/panel/anuncios?pendiente=1');
}

export async function adAction(f: FormData) {
  const c = must(db());
  const id = s(f, 'id', 60);
  const action = s(f, 'action', 20);
  const { data: ad } = await c.from('ad_campaigns').select('listing_id,owner_id,headline').eq('id', id).maybeSingle();
  if (!ad) return;
  if (action === 'approve' || action === 'reject') {
    const se = await requireAdmin();
    if (action === 'approve') await activateAd(id);
    else {
      await c.from('ad_campaigns').update({ status: 'rejected' }).eq('id', id);
      await notify(ad.owner_id as string, `Tu anuncio "${ad.headline}" no fue aprobado`, '/panel/anuncios');
    }
    await audit(se.user.email, `ad.${action}`, id);
    revalidatePath('/admin');
  } else if (action === 'end') {
    await guard(ad.listing_id as string, '/panel/anuncios');
    await c.from('ad_campaigns').update({ status: 'ended' }).eq('id', id);
  }
  revalidatePath('/panel/anuncios');
  revalidatePath('/');
}
