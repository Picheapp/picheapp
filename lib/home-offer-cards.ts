import type { Deal } from './deals';

export type HomeOffer = { id: string; title: string; business: string | null; town: string | null; price: number; endsAt: string };

export function homeOfferCards(deals: Deal[], now = Date.now()): HomeOffer[] {
  return deals.flatMap(d => {
    const price = Number(d.price);
    const end = Date.parse(d.ends_at);
    if (d.status !== 'approved' || !Number.isFinite(end) || end <= now || !Number.isFinite(price) || price <= 0
      || (d.quantity != null && Number(d.sold) >= Number(d.quantity))) return [];
    return [{ id:d.id, title:d.title, business:d.listings?.name || null, town:d.listings?.town || null, price, endsAt:d.ends_at }];
  }).sort((a,b) => Date.parse(a.endsAt)-Date.parse(b.endsAt));
}
