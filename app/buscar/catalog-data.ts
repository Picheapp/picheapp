import { events as editorialEvents } from '@/app/cartelera/events';
import { categories } from '@/lib/data';
import { db, featureOn } from '@/lib/auth';
import { liveDeals } from '@/lib/deals';
import { dealBookingRequirement, prOfferDeadline } from '@/lib/browse-offers';
import { getListings, type DbListing } from '@/lib/db';
import { catalogMatches, catalogQuery, searchText, type CatalogHit } from './catalog-query';

const serviceCategories = new Set(categories.filter(c => c.section === 'servicios').map(c => c.slug));
export const isCatalogService = (l: { category: string }) => serviceCategories.has(l.category);
const path = (base: string, id: string) => base + encodeURIComponent(id);

export function listingHit(l: Pick<DbListing, 'id' | 'name' | 'town' | 'category'>): CatalogHit {
  return { title: l.name, subtitle: l.town, kind: isCatalogService(l) ? 'service' : 'business', href: path('/negocio/', l.id) };
}

type EventRow = { id: string; title: string; starts_at: string; venue: string | null; town: string | null; price: number; photo_url: string | null };
type CouponRow = { id: string; listing_id: string; percent: number; title: string | null; expires: string | null; max_uses: number | null; uses: number; listings: { name:string; town:string; photo_url:string|null } | null };

type ClassifiedRow = { id: string; title: string; town: string | null; price: number | null; photo_url: string | null; boosted: boolean; category: string | null };

export async function otherCatalogHits(input: string, town?: string, limit = 24, quick = false) {
  const q = catalogQuery(input);
  const contains = (name: string, place?: string | null, ...rest: (string | null | undefined)[]) =>
    (!town || catalogMatches(town, place)) && catalogMatches(q, name, place, ...rest);
  const c = db();
  const [eventOn, marketOn] = await Promise.all([featureOn('feature_events'), featureOn('feature_marketplace')]);
  const when = Date.now();
  const now = new Date(when).toISOString();

  const native = async (): Promise<CatalogHit[]> => {
    if (!eventOn || !c) return [];
    let read = c.from('events').select('id,title,starts_at,venue,town,price,photo_url').eq('status', 'approved').gte('starts_at', now);
    if (quick && q) read = read.ilike('title', '%' + q + '%');
    if (town) read = read.ilike('town', '%' + town + '%');
    const { data } = await read.order('starts_at').limit(quick ? 6 : 200);
    return ((data || []) as EventRow[]).filter(e => contains(e.title, e.town, e.venue)).map(e => ({
      title: e.title, subtitle: [e.venue, e.town].filter(Boolean).join(' · '), kind: 'event',
      href: path('/eventos/', e.id), photo: e.photo_url, price: e.price == null ? null : Number(e.price), when: e.starts_at,
    }));
  };
  const editorial = (): CatalogHit[] => eventOn ? editorialEvents.filter(e => Date.parse(e.endsAt) > when && contains(e.title, e.town, e.venue, e.category)).map(e => ({
    title: e.title, subtitle: [e.venue, e.town].filter(Boolean).join(' · '), kind: 'event',
    href: path('/cartelera/', e.slug), when: e.startsAt,
  })) : [];
  const offers = async (): Promise<CatalogHit[]> => {
    if (!c) return [];
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Puerto_Rico' }).format(when);
    const [paid, couponRead] = await Promise.all([
      liveDeals({ limit: quick ? 60 : 180 }),
      c.from('coupons').select('id,listing_id,percent,title,expires,max_uses,uses,listings!inner(name,town,photo_url)')
        .eq('public', true).eq('active', true).eq('listings.status', 'approved')
        .or('expires.is.null,expires.gte.' + today).order('expires', { nullsFirst: false }).limit(quick ? 50 : 140),
    ]);
    const deals: CatalogHit[] = paid.deals.filter(d => contains(d.title, d.listings?.town, d.listings?.name, d.description)).map(d => ({
      title: d.title, subtitle: [d.listings?.name, d.listings?.town].filter(Boolean).join(' · '), kind: 'offer',
      href: path('/ofertas/', d.id), photo: d.photo_url || d.listings?.photo_url, price: Number(d.price),
      detail: dealBookingRequirement(d.terms) === 'required' ? 'Requiere reserva' : undefined,
    }));
    const free: CatalogHit[] = ((couponRead.data || []) as unknown as CouponRow[]).flatMap(o => {
      const listing = o.listings;
      const title = o.title || o.percent + '% de descuento';
      if (!listing || !(Number(o.percent) > 0) || (o.max_uses && o.uses >= o.max_uses) ||
          !contains(title, listing.town, listing.name, 'cupón gratis descuento')) return [];
      return [{ title, subtitle: [listing.name, listing.town].filter(Boolean).join(' · '), kind: 'offer',
        href: path('/negocio/', o.listing_id) + '#ofertas', photo: listing.photo_url, price: 0, coupon: true, key: o.id,
        detail: o.expires ? 'Hasta el ' + prOfferDeadline(o.expires) : undefined }];
    });
    return [...deals, ...free].slice(0, limit);
  };
  const market = async (): Promise<CatalogHit[]> => {
    if (!marketOn || !c) return [];
    let read = c.from('classifieds').select('id,title,town,price,photo_url,boosted,category').eq('status', 'approved');
    if (town) read = read.ilike('town', '%' + town + '%');
    if (quick && q) read = read.ilike('title', '%' + q + '%');
    const { data } = await read.order('created_at', { ascending: false }).limit(quick ? 6 : 180);
    return ((data || []) as ClassifiedRow[]).filter(i => contains(i.title, i.town, i.category)).slice(0, limit).map(i => ({
      title: i.title, subtitle: i.town, kind: 'market', href: path('/clasificados/', i.id),
      photo: i.photo_url, price: i.price == null ? null : Number(i.price), sponsored: Boolean(i.boosted),
    }));
  };
  const [nativeEvents, liveOffers, classifieds] = await Promise.all([native(), offers(), market()]);
  const events = [...nativeEvents, ...editorial()].sort((a, b) => Date.parse(a.when || '') - Date.parse(b.when || '')).slice(0, limit);
  return { events, offers: liveOffers, market: classifieds };
}

export async function matchingListingNames(q: string): Promise<CatalogHit[]> {
  const c = db();
  if (!c) return (await getListings({ q, mergeDuplicates: true })).slice(0, 12).map(listingHit);
  const words = q.split(' ').filter(Boolean);
  // Restrict field and query count for a request sent while the user types.
  const { data } = await c.from('listings').select('id,name,town,category').eq('status', 'approved')
    .ilike('name', '%' + words.join('%') + '%').limit(25);
  const ranked = ((data || []) as Pick<DbListing, 'id' | 'name' | 'town' | 'category'>[])
    .sort((a,b) => Number(searchText(b.name).startsWith(searchText(q))) - Number(searchText(a.name).startsWith(searchText(q))) || a.name.localeCompare(b.name, 'es-PR'));
  return ranked.slice(0, 12).map(listingHit);
}
