'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { addPoints, code, db, notify, requireSession } from '@/lib/auth';
import { canManage } from '@/lib/team';
import { publicOffers, POINTS_COUPON } from '@/lib/offers';
import { checkinTicket } from './more';
import { redeemVoucherCode } from './deals';

const s = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').trim().slice(0, max);

/** El dueño enseña o esconde un cupón en su perfil público. */
export async function couponPublic(f: FormData) {
  const se = await requireSession('/panel?tab=cupones');
  const c = db();
  const id = s(f, 'id', 60);
  if (!c) return;
  const { data: cp } = await c.from('coupons').select('listing_id,public').eq('id', id).maybeSingle();
  if (!cp || !(await canManage(cp.listing_id as string, se))) return;
  const { error } = await c.from('coupons').update({ public: !cp.public, title: s(f, 'title', 80) || null }).eq('id', id);
  if (error) redirect('/panel?tab=cupones&error=activar');
  revalidatePath(`/negocio/${cp.listing_id}`);
  redirect('/panel?tab=cupones&ok=1');
}

/** El cliente guarda una oferta: recibe un código con QR para enseñarlo en el negocio. */
export async function claimOffer(f: FormData) {
  const listing = s(f, 'listing_id', 100);
  const se = await requireSession(`/negocio/${listing}#ofertas`);
  const c = db();
  if (!c) redirect(`/negocio/${listing}`);
  const offer = (await publicOffers(listing)).find((o) => o.id === s(f, 'coupon_id', 60));
  if (!offer) redirect(`/negocio/${listing}?oferta=agotada#ofertas`);
  const { data: had } = await c!.from('coupon_claims').select('code').eq('coupon_id', offer!.id).eq('user_id', se.user.id).is('redeemed_at', null).maybeSingle();
  if (had) redirect(`/cupon/${had.code}`);
  const cc = `CP${code(7)}`;
  const { error } = await c!.from('coupon_claims').insert({ coupon_id: offer!.id, listing_id: listing, user_id: se.user.id, code: cc });
  if (error) redirect(`/negocio/${listing}?oferta=error#ofertas`);
  redirect(`/cupon/${cc}`);
}

/** Check-in: cupones de clientes (CP…), reservas (R…) y boletos. */
export async function checkinAny(f: FormData) {
  const se = await requireSession('/panel/checkin');
  const c = db();
  const tc = s(f, 'code', 20).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (c && tc.startsWith('CP')) {
    const { data: cl, error } = await c.from('coupon_claims').select('id,listing_id,user_id,redeemed_at,coupons(percent,code,uses)').eq('code', tc).maybeSingle();
    if (!error && cl) {
      if (!(await canManage(cl.listing_id as string, se))) redirect(`/panel/checkin?r=noexiste&c=${tc}`);
      if (cl.redeemed_at) redirect(`/panel/checkin?r=cupon-usado&c=${tc}`);
      const cp = (cl as unknown as { coupons: { percent: number; code: string; uses: number } | null }).coupons;
      await c.from('coupon_claims').update({ redeemed_at: new Date().toISOString() }).eq('id', cl.id);
      if (cp) await c.from('coupons').update({ uses: (cp.uses || 0) + 1 }).eq('code', cp.code).eq('listing_id', cl.listing_id);
      await addPoints(cl.user_id as string, POINTS_COUPON);
      await notify(cl.user_id as string, `Usaste tu cupón y ganaste ${POINTS_COUPON} puntos Pichea`, '/perfil');
      redirect(`/panel/checkin?r=cupon&c=${tc}&p=${cp?.percent ?? ''}`);
    }
  }
  if (tc.startsWith('OF')) {
    const to = await redeemVoucherCode(tc);
    if (to) redirect(to);
  }
  return checkinTicket(f);
}
