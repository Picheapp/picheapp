import { createClient as createPlainClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL, hasSupabase } from './supabase/env';
import { listings as sample, type Listing } from './data';
import { activePlan } from './plans';

export type DbListing = Listing & {
  verified?: boolean;
  photo_url?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  owner_id?: string | null;
  status?: string;
  hours?: string | null;
  website?: string | null;
  video_url?: string | null;
  plan?: string;
  plan_until?: string | null;
  views?: number;
  clicks?: number;
  price_from?: number | null;
  gallery?: string[];
  lat?: number | null;
  lng?: number | null;
  booking_mode?: string;
  slot_minutes?: number;
  open_hour?: number;
  close_hour?: number;
  price_day?: number | null;
  price_weekend?: number | null;
  extras?: { name: string; price: number }[];
  ical_import?: string | null;
  week_hours?: unknown;
  limit_to_hours?: boolean;
  features?: string[];
  services?: Service[];
  videos?: string[];
  google_url?: string | null;
  instagram?: string | null;
  facebook?: string | null;
  tiktok?: string | null;
};

type Row = {
  id: string;
  name: string;
  type: string;
  category: string;
  town: string;
  address: string;
  about: string;
  bg: string;
  featured: boolean;
  bookable: boolean;
  verified: boolean;
  photo_url: string | null;
  phone: string | null;
  whatsapp: string | null;
  owner_id: string | null;
  status: string;
  claimed: boolean;
  photo_credit: string | null;
  hours: string | null;
  website: string | null;
  video_url: string | null;
  plan: string;
  plan_until?: string | null;
  views: number;
  clicks: number;
  price_from: number | null;
  gallery: string[];
  lat: number | null;
  lng: number | null;
  booking_mode: string;
  slot_minutes: number;
  open_hour: number;
  close_hour: number;
  price_day: number | null;
  price_weekend: number | null;
  extras: { name: string; price: number }[];
  ical_import: string | null;
  week_hours: unknown;
  limit_to_hours: boolean;
  features: string[];
  services: Service[];
  videos: string[];
  google_url: string | null;
  instagram: string | null;
  facebook: string | null;
  tiktok: string | null;
};

export type Service = { name: string; price: number | null; duration?: string; description?: string };

export const LISTING_COLUMNS =
  'id,name,type,category,town,address,about,bg,featured,bookable,verified,photo_url,phone,whatsapp,owner_id,status,claimed,photo_credit,hours,website,video_url,plan,plan_until,views,clicks,price_from,gallery,lat,lng,booking_mode,slot_minutes,open_hour,close_hour,price_day,price_weekend,extras,ical_import,week_hours,limit_to_hours,features,services,videos,google_url,instagram,facebook,tiktok';

export function fromRow(r: Row): DbListing {
  return {
    id: r.id,
    name: r.name,
    type: r.type,
    category: r.category,
    town: r.town,
    address: r.address,
    about: r.about,
    bg: r.bg,
    // A paid plan turns on featured; once the plan lapses the listing stops being featured too.
    featured: r.featured && !(['pro', 'premium'].includes(r.plan) && activePlan(r.plan, r.plan_until) === 'free'),
    bookable: r.bookable,
    verified: r.verified,
    photo_url: r.photo_url,
    phone: r.phone,
    whatsapp: r.whatsapp,
    owner_id: r.owner_id,
    status: r.status,
    claimed: r.claimed,
    photo_credit: r.photo_credit,
    hours: r.hours,
    website: r.website,
    video_url: r.video_url,
    plan: activePlan(r.plan, r.plan_until),
    plan_until: r.plan_until ?? null,
    views: r.views,
    clicks: r.clicks,
    price_from: r.price_from,
    gallery: r.gallery || [],
    lat: r.lat,
    lng: r.lng,
    booking_mode: r.booking_mode,
    slot_minutes: r.slot_minutes,
    open_hour: r.open_hour,
    close_hour: r.close_hour,
    price_day: r.price_day,
    price_weekend: r.price_weekend,
    extras: Array.isArray(r.extras) ? r.extras : [],
    ical_import: r.ical_import,
    week_hours: r.week_hours ?? null,
    limit_to_hours: Boolean(r.limit_to_hours),
    features: r.features || [],
    services: Array.isArray(r.services) ? r.services : [],
    videos: r.videos || [],
    google_url: r.google_url ?? null,
    instagram: r.instagram ?? null,
    facebook: r.facebook ?? null,
    tiktok: r.tiktok ?? null,
  };
}

function publicClient() {
  return createPlainClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
}

// Horarios de ejemplo solo para la vista previa sin base de datos (nunca se usan con datos reales).
const SAMPLE_HOURS: Record<string, string> = {
  restaurantes: 'Lun–Jue 11am–10pm\nVie–Sáb 11am–12am\nDom 12pm–9pm',
  'vida-nocturna': 'Jue–Sáb 6pm–2am\nDom–Mié cerrado',
  museos: 'Mié–Dom 10am–5pm\nLun–Mar cerrado',
  compras: 'Lun–Sáb 9am–9pm\nDom 11am–7pm',
  botes: 'Todos los días 8am–5pm',
  alquileres: 'Todos los días 7am–7pm',
};
const sampleAsDb: DbListing[] = sample.map((l) => ({ ...l, verified: l.verified ?? true, status: 'approved', hours: SAMPLE_HOURS[l.category] ?? null }));

// Fotos repetidas: si la misma foto sale en negocios distintos (una foto genérica de comida, por ejemplo), no es la foto real de ninguno.
// Las sucursales de una misma marca (mismo nombre) sí pueden compartir foto.
let repCache: { at: number; set: Set<string> } | null = null;
const marca = (n: string) => n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2).join(' ');
async function repeatedPhotos(): Promise<Set<string>> {
  if (repCache && Date.now() - repCache.at < 5 * 60 * 1000) return repCache.set;
  const set = new Set<string>();
  const { data } = await publicClient().from('listings').select('name,photo_url').eq('status', 'approved').not('photo_url', 'is', null).limit(5000);
  const by = new Map<string, Set<string>>();
  for (const r of (data as { name: string; photo_url: string }[] | null) || []) {
    const k = r.photo_url.split('?')[0];
    if (!by.has(k)) by.set(k, new Set());
    by.get(k)!.add(marca(r.name));
  }
  for (const [k, names] of by) if (names.size > 1) set.add(k);
  repCache = { at: Date.now(), set };
  return set;
}
function sinRepetidas<T extends { photo_url?: string | null }>(l: T, rep: Set<string>): T {
  return l.photo_url && rep.has(l.photo_url.split('?')[0]) ? { ...l, photo_url: null } : l;
}

/** Tiene foto propia (no genérica ni repetida). */
export const hasPhoto = (l: { photo_url?: string | null }) => Boolean(l.photo_url);

export async function getListingCategoryCounts(): Promise<Record<string, number>> {
  const counts: Record<string, number> = Object.create(null);
  const count = (rows: { category: string }[]) => {
    for (const {category} of rows) counts[category] = (counts[category] || 0) + 1;
  };
  if (!hasSupabase) {
    count(sampleAsDb);
    return counts;
  }
  const client = publicClient();
  const size = 500;
  for (let offset=0; ; offset+=size) {
    const {data,error} = await client.from('listings').select('category').eq('status','approved')
      .order('id').range(offset,offset+size-1);
    if (error || !data) return {};
    count(data);
    if (data.length<size) return counts;
  }
}

export async function getListings(opts: { category?: string; categories?: readonly string[]; featured?: boolean; q?: string; town?: string } = {}): Promise<DbListing[]> {
  if (!hasSupabase) {
    let out = sampleAsDb;
    if (opts.category) out = out.filter((l) => l.category === opts.category);
    const allowed = opts.categories;
    if (allowed?.length) out = out.filter((l) => allowed.includes(l.category));
    if (opts.featured) out = out.filter((l) => l.featured);
    if (opts.town) out = out.filter((l) => l.town.toLowerCase().includes(opts.town!.toLowerCase()));
    if (opts.q) {
      const s = opts.q.toLowerCase();
      out = out.filter((l) => [l.name, l.type, l.category, l.town, l.address].some((f) => f.toLowerCase().includes(s)));
    }
    return out;
  }

  let query = publicClient().from('listings').select(LISTING_COLUMNS).eq('status', 'approved');
  if (opts.category) query = query.eq('category', opts.category);
  if (opts.categories?.length) query = query.in('category', opts.categories);
  if (opts.featured) query = query.eq('featured', true);
  if (opts.town) query = query.ilike('town', `%${opts.town.replace(/[%,()]/g, ' ')}%`);
  if (opts.q) {
    const s = opts.q.replace(/[%,()]/g, ' ').trim();
    if (s) query = query.or(`name.ilike.%${s}%,type.ilike.%${s}%,town.ilike.%${s}%,address.ilike.%${s}%,category.ilike.%${s}%`);
  }
  const { data, error } = await query.order('plan', { ascending: false }).order('featured', { ascending: false }).order('created_at', { ascending: false }).limit(1000);
  if (error || !data) {
    console.error('getListings', error);
    return [];
  }
  const rep = await repeatedPhotos();
  return (data as unknown as Row[]).map((r) => sinRepetidas(fromRow(r), rep));
}

export async function getListing(id: string): Promise<DbListing | null> {
  if (!hasSupabase) return sampleAsDb.find((l) => l.id === id) ?? null;
  const { data, error } = await publicClient()
    .from('listings')
    .select(LISTING_COLUMNS)
    .eq('id', id)
    .eq('status', 'approved')
    .maybeSingle();
  if (error || !data) return null;
  return sinRepetidas(fromRow(data as unknown as Row), await repeatedPhotos());
}

export function slugify(name: string) {
  return (
    name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50) || 'negocio'
  );
}

export type Rating = { avg: number; count: number };

/** Promedio de estrellas de las reseñas aprobadas de cada negocio. */
export async function getRatings(ids: string[]): Promise<Record<string, Rating>> {
  const out: Record<string, Rating> = {};
  if (!hasSupabase || ids.length === 0) return out;
  const { data, error } = await publicClient().from('reviews').select('listing_id,rating').in('listing_id', ids.slice(0, 500)).eq('status', 'approved').limit(5000);
  if (error || !data) return out;
  const acc: Record<string, { sum: number; n: number }> = {};
  for (const r of data as { listing_id: string; rating: number }[]) {
    const a = (acc[r.listing_id] ||= { sum: 0, n: 0 });
    a.sum += Number(r.rating) || 0;
    a.n += 1;
  }
  for (const [id, a] of Object.entries(acc)) out[id] = { avg: Math.round((a.sum / a.n) * 10) / 10, count: a.n };
  return out;
}
