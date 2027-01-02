import { createClient as createPlainClient } from '@supabase/supabase-js';
import { unstable_cache } from 'next/cache';
import { SUPABASE_ANON_KEY, SUPABASE_URL, hasSupabase } from './supabase/env';
import { PUBLIC_READ_MS, timedFetch } from './supabase/timeout';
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
  return createPlainClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: timedFetch(PUBLIC_READ_MS) },
  });
}

// Caché compartida de lecturas públicas: muchas visitas (o un robot) a la misma página
// hacen una sola consulta a Supabase cada pocos minutos en vez de una por visita.
const LIST_TTL = 300;
const ITEM_TTL = 120;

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
const repeatedPhotoList = unstable_cache(async (): Promise<string[]> => {
  const { data, error } = await publicClient().from('listings').select('name,photo_url').eq('status', 'approved').not('photo_url', 'is', null).limit(5000);
  if (error) throw new Error('repeatedPhotos: ' + error.message);
  const by = new Map<string, Set<string>>();
  for (const r of (data as { name: string; photo_url: string }[] | null) || []) {
    const k = r.photo_url.split('?')[0];
    if (!by.has(k)) by.set(k, new Set());
    by.get(k)!.add(marca(r.name));
  }
  return [...by].filter(([, names]) => names.size > 1).map(([k]) => k);
}, ['pichea-repeated-photos-v1'], { revalidate: LIST_TTL, tags: ['listings'] });

async function repeatedPhotos(): Promise<Set<string>> {
  if (repCache && Date.now() - repCache.at < 5 * 60 * 1000) return repCache.set;
  try {
    const set = new Set(await repeatedPhotoList());
    repCache = { at: Date.now(), set };
    return set;
  } catch (e) {
    console.error('repeatedPhotos', e);
    return repCache?.set ?? new Set();
  }
}
function sinRepetidas<T extends { photo_url?: string | null }>(l: T, rep: Set<string>): T {
  return l.photo_url && rep.has(l.photo_url.split('?')[0]) ? { ...l, photo_url: null } : l;
}

/** Tiene foto propia (no genérica ni repetida). */
export const hasPhoto = (l: { photo_url?: string | null }) => Boolean(l.photo_url);

const cachedCategoryCounts = unstable_cache(listingCategoryCounts, ['pichea-category-counts-v1'], { revalidate: LIST_TTL, tags: ['listings'] });

export async function getListingCategoryCounts(): Promise<Record<string, number>> {
  try {
    return await cachedCategoryCounts();
  } catch (e) {
    console.error('getListingCategoryCounts', e);
    return {};
  }
}

async function listingCategoryCounts(): Promise<Record<string, number>> {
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
    if (error || !data) throw new Error('categoryCounts: ' + (error?.message || 'sin datos'));
    count(data);
    if (data.length<size) return counts;
  }
}

type ListingQuery = { category?: string; categories?: readonly string[]; featured?: boolean; q?: string; town?: string; complete?: boolean; photoOnly?: boolean };

async function queryListingPage(opts: ListingQuery, withPhoto: boolean, offset: number, limit: number): Promise<Row[]> {
    let query = publicClient().from('listings').select(LISTING_COLUMNS).eq('status', 'approved');
    query = withPhoto ? query.not('photo_url', 'is', null).neq('photo_url', '') : query.or('photo_url.is.null,photo_url.eq.""');
    if (opts.category) query = query.eq('category', opts.category);
    if (opts.categories?.length) query = query.in('category', opts.categories);
    if (opts.featured) query = query.eq('featured', true);
    if (opts.town) query = query.ilike('town', `%${opts.town.replace(/[%,()]/g, ' ')}%`);
    if (opts.q) {
      const s = opts.q.replace(/[%,()]/g, ' ').trim();
      if (s) query = query.or(`name.ilike.%${s}%,type.ilike.%${s}%,town.ilike.%${s}%,address.ilike.%${s}%,category.ilike.%${s}%`);
    }
    const { data, error } = await query.order('plan', { ascending: false }).order('featured', { ascending: false }).order('created_at', { ascending: false }).order('id', { ascending: true }).range(offset, offset + limit - 1);
    if (error || !data) {
      console.error('getListings', error);
      // Lanzar evita guardar una lista vacía en la caché cuando la base falla.
      throw new Error('getListings: ' + (error?.message || 'sin datos'));
    }
    return data as unknown as Row[];
}

const cachedListingPage = unstable_cache(queryListingPage, ['pichea-listing-page-v2'], { revalidate: LIST_TTL, tags: ['listings'] });

async function fetchListings(opts: ListingQuery): Promise<DbListing[]> {
  if (!hasSupabase) {
    let out = sampleAsDb;
    if (opts.category) out = out.filter((l) => l.category === opts.category);
    const allowed = opts.categories;
    if (allowed?.length) out = out.filter((l) => allowed.includes(l.category));
    if (opts.featured) out = out.filter((l) => l.featured);
    if (opts.photoOnly) out = out.filter(hasPhoto);
    if (opts.town) out = out.filter((l) => l.town.toLowerCase().includes(opts.town!.toLowerCase()));
    if (opts.q) {
      const s = opts.q.toLowerCase();
      out = out.filter((l) => [l.name, l.type, l.category, l.town, l.address].some((f) => f.toLowerCase().includes(s)));
    }
    return out;
  }

  // Mantener la consulta acotada para la portada; el directorio completo y la búsqueda
  // recorren todas las páginas sin depender del máximo de PostgREST.
  const MAX = 1000;
  let rows: Row[];
  if (opts.complete) {
    const all = async (withPhoto: boolean) => {
      const out: Row[] = [];
      const size = 500;
      for (let offset = 0; ; offset += size) {
        const batch = await cachedListingPage(opts, withPhoto, offset, size);
        out.push(...batch);
        if (batch.length < size) return out;
      }
    };
    const [photos, other] = await Promise.all([all(true), opts.photoOnly ? Promise.resolve([]) : all(false)]);
    rows = [...new Map([...photos, ...other].map(r => [r.id, r])).values()];
  } else {
    const withPhoto = await queryListingPage(opts, true, 0, MAX);
    rows = !opts.photoOnly && withPhoto.length < MAX ? [...withPhoto, ...(await queryListingPage(opts, false, 0, MAX - withPhoto.length))] : withPhoto;
  }
  // Los planes pagos conservan su prioridad aunque no tengan foto.
  const paid = (r: Row) => Number(r.plan !== 'free');
  const data = [...rows].sort((a, b) => paid(b) - paid(a));
  const rep = await repeatedPhotos();
  return data.map((r) => sinRepetidas(fromRow(r), rep));
}

const cachedListings = unstable_cache(fetchListings, ['pichea-listings-v1'], { revalidate: LIST_TTL, tags: ['listings'] });

export async function getListings(opts: ListingQuery = {}): Promise<DbListing[]> {
  if (!hasSupabase) return fetchListings(opts);
  // Normaliza la llave para que variantes del mismo pedido compartan la caché.
  const key: ListingQuery = {
    category: opts.category || undefined,
    categories: opts.categories?.length ? [...opts.categories].sort() : undefined,
    featured: opts.featured || undefined,
    q: opts.q?.trim().toLowerCase().slice(0, 80) || undefined,
    town: opts.town?.trim().slice(0, 60) || undefined,
    complete: opts.complete || undefined,
    photoOnly: opts.photoOnly || undefined,
  };
  const memoKey = JSON.stringify(key);
  const hit = listingMemo.get(memoKey);
  if (hit && Date.now() - hit.at < 60_000) return hit.rows;
  try {
    // El catálogo completo puede superar el límite de tamaño de la caché de Next.
    // Las páginas individuales ya se cachean; no almacenar un objeto enorme en esa caché.
    const rows = key.complete ? await fetchListings(key) : await cachedListings(key);
    if (listingMemo.size > 200) listingMemo.clear();
    // Los resultados grandes se conservan solo por páginas en la caché compartida.
    if (rows.length <= 1000) listingMemo.set(memoKey, { at: Date.now(), rows });
    return rows;
  } catch (e) {
    console.error('getListings', e);
    // Si la base falla, mejor mostrar la última lista conocida que una página vacía.
    return hit?.rows ?? [];
  }
}
// Copia en memoria por instancia (la caché de Next no guarda objetos de más de 2 MB).
const listingMemo = new Map<string, { at: number; rows: DbListing[] }>();


type MapListing = Pick<DbListing, 'id'|'name'|'type'|'category'|'town'|'address'|'lat'|'lng'|'photo_url'|'gallery'|'week_hours'|'hours'>;
const MAP_PAGE = 1000;

// Cursor de ID estable: solamente campos públicos, nunca envía el perfil completo.
const cachedMapPage = unstable_cache(async (after: string): Promise<MapListing[]> => {
  let query = publicClient().from('listings')
    .select('id,name,type,category,town,address,lat,lng,photo_url,gallery,week_hours,hours')
    .eq('status', 'approved');
  if (after) query = query.gt('id', after);
  const { data, error } = await query.order('id', { ascending: true }).limit(MAP_PAGE);
  if (error || !data) throw new Error('mapPage: ' + (error?.message || 'sin datos'));
  return data as MapListing[];
}, ['pichea-map-page-v1'], { revalidate: LIST_TTL, tags: ['listings'] });

export async function getMapListingPage(after: string): Promise<{ rows: MapListing[]; next: string|null }> {
  const raw = hasSupabase ? await cachedMapPage(after) : sampleAsDb.filter(r => !after || r.id > after).slice().sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0).slice(0, MAP_PAGE);
  const repeated = hasSupabase ? await repeatedPhotos() : new Set<string>();
  return { rows: raw.map(r => sinRepetidas(r, repeated)), next: raw.length === MAP_PAGE ? raw[raw.length-1].id : null };
}

const cachedListing = unstable_cache(async (id: string): Promise<DbListing | null> => {
  const { data, error } = await publicClient()
    .from('listings')
    .select(LISTING_COLUMNS)
    .eq('id', id)
    .eq('status', 'approved')
    .maybeSingle();
  if (error) throw new Error('getListing: ' + error.message);
  if (!data) return null;
  return sinRepetidas(fromRow(data as unknown as Row), await repeatedPhotos());
}, ['pichea-listing-v1'], { revalidate: ITEM_TTL, tags: ['listings'] });

export async function getListing(id: string): Promise<DbListing | null> {
  if (!hasSupabase) return sampleAsDb.find((l) => l.id === id) ?? null;
  if (!id || id.length > 200) return null;
  try {
    return await cachedListing(id);
  } catch (e) {
    console.error('getListing', e);
    return null;
  }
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
const cachedRatings = unstable_cache(async (ids: string[]): Promise<Record<string, Rating>> => {
  const out: Record<string, Rating> = {};
  let query = publicClient().from('reviews').select('listing_id,rating').eq('status', 'approved');
  if (ids.length) query = query.in('listing_id', ids);
  const { data, error } = await query.order('created_at', { ascending: false }).limit(5000);
  if (error) throw new Error('getRatings: ' + error.message);
  const acc: Record<string, { sum: number; n: number }> = {};
  for (const r of (data || []) as { listing_id: string; rating: number }[]) {
    const a = (acc[r.listing_id] ||= { sum: 0, n: 0 });
    a.sum += Number(r.rating) || 0;
    a.n += 1;
  }
  for (const [id, a] of Object.entries(acc)) out[id] = { avg: Math.round((a.sum / a.n) * 10) / 10, count: a.n };
  return out;
}, ['pichea-ratings-v1'], { revalidate: LIST_TTL, tags: ['reviews'] });

export async function getRatings(ids: string[]): Promise<Record<string, Rating>> {
  if (!hasSupabase || ids.length === 0) return {};
  try {
    const unique = [...new Set(ids)].sort();
    // Con muchas fichas sale mejor leer las reseñas aprobadas que mandar miles de ids.
    if (unique.length <= 300) return await cachedRatings(unique);
    const all = await cachedRatings([]);
    return Object.fromEntries(unique.filter((id) => all[id]).map((id) => [id, all[id]]));
  } catch (e) {
    console.error('getRatings', e);
    return {};
  }
}
