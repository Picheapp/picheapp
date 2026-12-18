'use server';

import { notifyFans } from '@/lib/fans';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { addPoints, audit, code, db, notify, requireAdmin, requireSession } from '@/lib/auth';
import { canManage } from '@/lib/team';
import { createCheckout, hasStripe } from '@/lib/stripe';
import { getDeal, isLive, syncVoucher, type Voucher } from '@/lib/deals';
import { POINTS_COUPON } from '@/lib/offers';

const s = (f: FormData, k: string, max = 500) => String(f.get(k) ?? '').trim().slice(0, max);
const n = (f: FormData, k: string) => {
  const v = Number(String(f.get(k) ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : null;
};

async function upload(f: FormData, owner: string, name: string): Promise<string | null> {
  const file = f.get('foto');
  if (!file || typeof file !== 'object' || !('size' in file) || (file as File).size === 0) return null;
  const fl = file as File;
  if (fl.size > 4 * 1024 * 1024 || !fl.type.startsWith('image/')) return null;
  const c = db();
  if (!c) return null;
  const ext = (fl.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const path = `${owner}/oferta-${name}-${Date.now().toString(36)}.${ext}`;
  const { error } = await c.storage.from('listing-photos').upload(path, fl, { contentType: fl.type, upsert: true });
  return error ? null : c.storage.from('listing-photos').getPublicUrl(path).data.publicUrl;
}

/** El negocio crea una oferta pagada. Entra como pendiente hasta que el admin la apruebe. */
export async function createDeal(f: FormData) {
  const se = await requireSession('/panel/ofertas');
  const c = db();
  const listing = s(f, 'listing_id', 100);
  if (!c || !(await canManage(listing, se))) redirect('/panel/ofertas?error=negocio');
  const title = s(f, 'title', 100);
  const price = n(f, 'price');
  const value = n(f, 'value');
  const ends = s(f, 'ends', 20);
  if (!title || !price) redirect('/panel/ofertas?error=datos');
  if (value && value <= price!) redirect('/panel/ofertas?error=valor');
  // Fecha y hora de PR (UTC-4) → UTC.
  const endsAt = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(ends) ? new Date(`${ends}:00-04:00`) : /^\d{4}-\d{2}-\d{2}$/.test(ends) ? new Date(`${ends}T23:59:00-04:00`) : null;
  if (!endsAt || endsAt.getTime() < Date.now() + 3600e3) redirect('/panel/ofertas?error=fecha');
  const ru = s(f, 'redeem_until', 10);
  const redeem = /^\d{4}-\d{2}-\d{2}$/.test(ru) ? ru : null;
  if (redeem && new Date(`${redeem}T23:59:00-04:00`) < endsAt!) redirect('/panel/ofertas?error=canje');
  const id = crypto.randomUUID();
  const photo = await upload(f, se.user.id, id.slice(0, 8));
  const { error } = await c!.from('deals').insert({
    id,
    listing_id: listing,
    owner_id: se.user.id,
    title,
    description: s(f, 'description', 1200),
    terms: s(f, 'terms', 800),
    price,
    value,
    photo_url: photo,
    quantity: Math.floor(Number(f.get('quantity')) || 0) || null,
    max_per_user: Math.max(1, Math.min(20, Math.floor(Number(f.get('max_per_user')) || 5))),
    ends_at: endsAt!.toISOString(),
    redeem_until: redeem,
    status: 'pending',
  });
  if (error) redirect(`/panel/ofertas?error=${encodeURIComponent(error.message.slice(0, 100))}`);
  await audit(se.user.email, 'crear oferta pagada', title);
  redirect('/panel/ofertas?ok=nueva');
}

/** El negocio pausa, reanuda o borra su oferta (borrar solo si no ha vendido). */
export async function dealOwnerAction(f: FormData) {
  const se = await requireSession('/panel/ofertas');
  const c = db();
  const d = await getDeal(s(f, 'id', 60));
  if (!c || !d || !(await canManage(d.listing_id, se))) redirect('/panel/ofertas');
  const action = s(f, 'action', 20);
  if (action === 'pause' && d!.status === 'approved') await c!.from('deals').update({ status: 'paused' }).eq('id', d!.id);
  if (action === 'resume' && d!.status === 'paused') await c!.from('deals').update({ status: 'approved' }).eq('id', d!.id);
  if (action === 'delete') {
    if (d!.sold > 0) redirect('/panel/ofertas?error=vendida');
    await c!.from('deals').delete().eq('id', d!.id);
  }
  revalidatePath('/ofertas');
  redirect('/panel/ofertas?ok=1');
}

/** Admin: aprobar, rechazar o pausar ofertas. */
export async function dealAdminAction(f: FormData) {
  const se = await requireAdmin('/admin/ofertas');
  const c = db();
  const d = await getDeal(s(f, 'id', 60));
  if (!c || !d) redirect('/admin/ofertas');
  const action = s(f, 'action', 20);
  const status = action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : action === 'pause' ? 'paused' : null;
  if (status) {
    await c!.from('deals').update({ status }).eq('id', d!.id);
    if (status === 'approved' && d!.status !== 'approved') {
      const name = (d as unknown as { listings?: { name?: string } | null }).listings?.name;
      await notifyFans(d!.listing_id, `${name || 'Un negocio que sigues'} tiene una oferta nueva: ${d!.title}`, `/ofertas/${d!.id}`, d!.owner_id);
    }
    if (d!.owner_id && status !== 'paused') await notify(d!.owner_id, status === 'approved' ? `Tu oferta "${d!.title}" ya está a la venta en Pichea` : `Tu oferta "${d!.title}" no fue aprobada`, '/panel/ofertas');
  }
  await audit(se.user.email, `oferta: ${action}`, d!.id);
  revalidatePath('/ofertas');
  redirect('/admin/ofertas?ok=1');
}

/** El cliente compra una oferta: crea el voucher y lo manda a pagar con Stripe. */
export async function buyDeal(f: FormData) {
  const id = s(f, 'deal_id', 60);
  const se = await requireSession(`/ofertas/${id}`);
  const c = db();
  const d = await getDeal(id);
  if (!c || !d || !isLive(d)) redirect(`/ofertas/${id}?error=agotada`);
  const room = d!.quantity ? d!.quantity - d!.sold : 99;
  const qty = Math.max(1, Math.min(Math.floor(Number(f.get('qty')) || 1), d!.max_per_user, room));
  const { data: mine } = await c!.from('deal_vouchers').select('qty').eq('deal_id', d!.id).eq('user_id', se.user.id).in('status', ['paid', 'redeemed']);
  const had = ((mine as { qty: number }[]) || []).reduce((k, v) => k + v.qty, 0);
  if (had + qty > d!.max_per_user) redirect(`/ofertas/${id}?error=limite`);
  if (!hasStripe()) redirect(`/ofertas/${id}?error=pagos`);
  const amount = Math.round(Number(d!.price) * qty * 100) / 100;
  const vid = crypto.randomUUID();
  const { data: p, error: pe } = await c!.from('payments').insert({ user_id: se.user.id, kind: 'deal', ref: vid, amount, provider: 'stripe' }).select('id').single();
  if (pe || !p) redirect(`/ofertas/${id}?error=pago`);
  const { error } = await c!.from('deal_vouchers').insert({ id: vid, deal_id: d!.id, listing_id: d!.listing_id, user_id: se.user.id, code: `OF${code(7)}`, qty, amount, payment_id: p!.id, status: 'pending' });
  if (error) redirect(`/ofertas/${id}?error=pago`);
  const url = await createCheckout({ name: `${d!.title} — ${d!.listings?.name || 'Pichea'}`, amount: Number(d!.price), qty, paymentId: p!.id as string, email: se.user.email, cancelPath: `/ofertas/${id}` });
  if (!url) redirect(`/ofertas/${id}?error=pago`);
  redirect(url!);
}

/** Check-in de una oferta pagada (código OF…). Devuelve la ruta del resultado, o null si el código no es de una oferta. */
export async function redeemVoucherCode(tc: string): Promise<string | null> {
  const se = await requireSession('/panel/checkin');
  const c = db();
  if (!c || !tc.startsWith('OF')) return null;
  const { data, error } = await c.from('deal_vouchers').select('*').eq('code', tc).maybeSingle();
  if (error || !data) return null;
  const v = await syncVoucher(data as Voucher);
  if (!(await canManage(v.listing_id, se))) return `/panel/checkin?r=noexiste&c=${tc}`;
  if (v.status === 'redeemed') return `/panel/checkin?r=oferta-usada&c=${tc}`;
  if (v.status !== 'paid') return `/panel/checkin?r=oferta-sin-pago&c=${tc}`;
  const d = await getDeal(v.deal_id);
  if (d?.redeem_until && new Date(`${d.redeem_until}T23:59:59-04:00`).getTime() < Date.now()) return `/panel/checkin?r=oferta-expirada&c=${tc}`;
  await c.from('deal_vouchers').update({ status: 'redeemed', redeemed_at: new Date().toISOString() }).eq('id', v.id).eq('status', 'paid');
  await addPoints(v.user_id, POINTS_COUPON);
  await notify(v.user_id, `Usaste tu oferta "${d?.title || ''}" y ganaste ${POINTS_COUPON} puntos Pichea`, '/perfil');
  return `/panel/checkin?r=oferta&c=${tc}&n=${v.qty}`;
}
