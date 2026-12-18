// Ofertas pagadas: el cliente paga en Pichea, recibe un QR y lo canjea en el negocio antes de que expire.
import { createAdminClient } from '@/lib/supabase/server';

export type Deal = {
  id: string;
  listing_id: string;
  owner_id: string | null;
  title: string;
  description: string;
  terms: string;
  price: number;
  value: number | null;
  photo_url: string | null;
  quantity: number | null;
  sold: number;
  max_per_user: number;
  ends_at: string;
  redeem_until: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'paused';
  created_at: string;
  listings?: { name: string; town: string; photo_url: string | null } | null;
};

export type Voucher = { id: string; deal_id: string; listing_id: string; user_id: string; code: string; qty: number; amount: number; payment_id: string | null; status: string; redeemed_at: string | null; created_at: string };

const COLS = 'id,listing_id,owner_id,title,description,terms,price,value,photo_url,quantity,sold,max_per_user,ends_at,redeem_until,status,created_at,listings(name,town,photo_url)';

export const isLive = (d: Pick<Deal, 'status' | 'ends_at' | 'quantity' | 'sold'>) => d.status === 'approved' && new Date(d.ends_at).getTime() > Date.now() && (!d.quantity || d.sold < d.quantity);
export const left = (d: Pick<Deal, 'quantity' | 'sold'>) => (d.quantity ? Math.max(0, d.quantity - d.sold) : null);
export const savePct = (d: Pick<Deal, 'price' | 'value'>) => (d.value && Number(d.value) > Number(d.price) ? Math.round((1 - Number(d.price) / Number(d.value)) * 100) : null);

/** Ofertas a la venta (aprobadas, sin expirar y con cupo). */
export async function liveDeals(opts: { listingId?: string; limit?: number } = {}): Promise<{ deals: Deal[]; ready: boolean }> {
  const c = createAdminClient();
  if (!c) return { deals: [], ready: false };
  let q = c.from('deals').select(COLS).eq('status', 'approved').gt('ends_at', new Date().toISOString()).order('ends_at').limit(opts.limit ?? 60);
  if (opts.listingId) q = q.eq('listing_id', opts.listingId);
  const { data, error } = await q;
  if (error) return { deals: [], ready: false };
  return { deals: ((data as unknown as Deal[]) || []).filter(isLive), ready: true };
}

export async function getDeal(id: string): Promise<Deal | null> {
  const c = createAdminClient();
  if (!c || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await c.from('deals').select(COLS).eq('id', id).maybeSingle();
  return (data as unknown as Deal) || null;
}

export async function listDeals(filter: { ids?: string[]; status?: string } = {}): Promise<{ deals: Deal[]; ready: boolean }> {
  const c = createAdminClient();
  if (!c) return { deals: [], ready: false };
  let q = c.from('deals').select(COLS).order('created_at', { ascending: false }).limit(200);
  if (filter.ids) q = q.in('listing_id', filter.ids.length ? filter.ids : ['__none__']);
  if (filter.status) q = q.eq('status', filter.status);
  const { data, error } = await q;
  if (error) return { deals: [], ready: false };
  return { deals: (data as unknown as Deal[]) || [], ready: true };
}

/** Un voucher pendiente cuyo pago ya entró pasa a pagado (el webhook de Stripe marca el pago). */
export async function syncVoucher(v: Voucher): Promise<Voucher> {
  if (v.status !== 'pending' || !v.payment_id) return v;
  const c = createAdminClient();
  if (!c) return v;
  const { data: p } = await c.from('payments').select('status').eq('id', v.payment_id).maybeSingle();
  if (p?.status !== 'paid') return v;
  const { data: upd } = await c.from('deal_vouchers').update({ status: 'paid' }).eq('id', v.id).eq('status', 'pending').select('id');
  if (upd && upd.length) {
    const { data: d } = await c.from('deals').select('sold').eq('id', v.deal_id).maybeSingle();
    await c.from('deals').update({ sold: Number(d?.sold || 0) + v.qty }).eq('id', v.deal_id);
  }
  return { ...v, status: 'paid' };
}

/** Ventas de ofertas: cobrado, comisión de Pichea y vouchers canjeados. */
export function dealMoney(vouchers: Pick<Voucher, 'status' | 'amount' | 'qty'>[], pct: number) {
  const paid = vouchers.filter((v) => v.status === 'paid' || v.status === 'redeemed');
  const gross = paid.reduce((n, v) => n + Number(v.amount || 0), 0);
  const fee = Math.round(gross * pct) / 100;
  return { gross, fee, net: gross - fee, sold: paid.reduce((n, v) => n + (v.qty || 1), 0), redeemed: vouchers.filter((v) => v.status === 'redeemed').reduce((n, v) => n + (v.qty || 1), 0) };
}
