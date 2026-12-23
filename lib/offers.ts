// Ofertas públicas (cupones que el negocio enseña en su perfil) y cupones que guarda cada cliente.
import { createAdminClient } from '@/lib/supabase/server';

export type Offer = { id: string; listing_id: string; code: string; percent: number; title: string | null; expires: string | null; max_uses: number | null; uses: number };

export async function publicOffers(listingId: string): Promise<Offer[]> {
  const c = createAdminClient();
  if (!c) return [];
  const { data, error } = await c.from('coupons').select('id,listing_id,code,percent,title,expires,max_uses,uses').eq('listing_id', listingId).eq('active', true).eq('public', true);
  if (error) return [];
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Puerto_Rico' });
  return ((data as Offer[]) || []).filter((o) => (!o.expires || o.expires >= today) && (!o.max_uses || o.uses < o.max_uses));
}

export const LEVELS = [
  { min: 0, name: 'Bronce', nameEn: 'Bronze', perk: 'Gana puntos con cada compra, reserva y cupón.', perkEn: 'Earn points with purchases, bookings and coupons.' },
  { min: 100, name: 'Plata', nameEn: 'Silver', perk: 'Eres cliente frecuente de Pichea. Sigue sumando para llegar a Oro.', perkEn: 'You’re a Pichea regular. Keep earning points to reach Gold.' },
  { min: 500, name: 'Oro', nameEn: 'Gold', perk: 'Estás entre los clientes más activos de Pichea.', perkEn: 'You’re one of Pichea’s most active customers.' },
];
export function levelOf(points: number) {
  const i = LEVELS.reduce((k, l, j) => (points >= l.min ? j : k), 0);
  return { ...LEVELS[i], next: LEVELS[i + 1] || null };
}
export const POINTS_COUPON = 10;
