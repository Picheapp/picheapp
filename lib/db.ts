import { createClient as createPlainClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL, hasSupabase } from './supabase/env';
import { listings as sample, type Listing } from './data';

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
};

export const LISTING_COLUMNS =
  'id,name,type,category,town,address,about,bg,featured,bookable,verified,photo_url,phone,whatsapp,owner_id,status,claimed,photo_credit,hours,website,video_url,plan,views,clicks,price_from,gallery,lat,lng,booking_mode,slot_minutes,open_hour,close_hour,price_day,price_weekend,extras,ical_import';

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
    featured: r.featured,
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
    plan: r.plan,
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
  };
}

function publicClient() {
  return createPlainClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
}

const sampleAsDb: DbListing[] = sample.map((l) => ({ ...l, verified: l.verified ?? true, status: 'approved' }));

export async function getListings(opts: { category?: string; featured?: boolean; q?: string; town?: string } = {}): Promise<DbListing[]> {
  if (!hasSupabase) {
    let out = sampleAsDb;
    if (opts.category) out = out.filter((l) => l.category === opts.category);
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
  if (opts.featured) query = query.eq('featured', true);
  if (opts.town) query = query.ilike('town', `%${opts.town.replace(/[%,()]/g, ' ')}%`);
  if (opts.q) {
    const s = opts.q.replace(/[%,()]/g, ' ').trim();
    if (s) query = query.or(`name.ilike.%${s}%,type.ilike.%${s}%,town.ilike.%${s}%,address.ilike.%${s}%,category.ilike.%${s}%`);
  }
  const { data, error } = await query.order('plan', { ascending: false }).order('featured', { ascending: false }).order('created_at', { ascending: false }).limit(200);
  if (error || !data) {
    console.error('getListings', error);
    return [];
  }
  return (data as unknown as Row[]).map(fromRow);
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
  return fromRow(data as unknown as Row);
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
