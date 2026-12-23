import 'server-only';
import { db, notify, requireSession } from '@/lib/auth';
import { digitalAccess } from '@/lib/digital-access';
import { connectEnabled, validSlug } from '@/lib/connect-server';
import { hasStripeWebhook, siteUrl, type StripeCheckoutSession } from '@/lib/stripe';
import { notFound } from 'next/navigation';
import type { Location, Details } from './commerce';
export const panel = '/panel/connect/comercio';
export const enabled = () => connectEnabled() && process.env.PICHEA_COMMERCE_ENABLED === '1';
export const live = () => process.env.PICHEA_COMMERCE_MODE === 'live';
export const accountReady = () =>
  enabled() &&
  hasStripeWebhook() &&
  /^https:\/\//.test(siteUrl()) &&
  (live()
    ? process.env.PICHEA_COMMERCE_ALLOW_LIVE === '1' && process.env.STRIPE_SECRET_KEY?.startsWith('sk_live_')
    : process.env.PICHEA_COMMERCE_MODE === 'test' && process.env.STRIPE_SECRET_KEY?.startsWith('sk_test_'));
export type Branch = Location & { staff: string[]; edit_token: string };
export type Order = {
  id: string;
  listing: string;
  location: string;
  owner_id: string;
  live: boolean;
  destination: string;
  total: number;
  fee: number;
  state: string;
  checkout: string | null;
  intent: string | null;
  details: Details;
  created_at: string;
};
export async function manage(id: string) {
  if (!enabled()) notFound();
  const s = await requireSession(panel),
    a = await digitalAccess(s, id);
  if (!a) notFound();
  const { data: site, error } = await a.c
    .from('cc_sites')
    .select('*')
    .eq('listing', id)
    .eq('owner_id', a.a.activated_owner_id)
    .maybeSingle();
  if (error) throw Error('Falta preparar las tablas de Connect');
  const { data, error: e } = await a.c.from('cc_locations').select('*').eq('listing', id).order('name');
  if (e) throw Error('No se pudieron leer los locales');
  const locations: Branch[] = site ? data.filter((l: Branch) => a.owner || l.staff.includes(a.email)) : [];
  return { ...a, s, site, locations, ownerId: a.a.activated_owner_id as string };
}
export async function publicSite(slug: string) {
  const c = db();
  if (!enabled() || !c || !validSlug(slug)) return;
  const { data: a } = await c
    .from('connect_accounts')
    .select('listing_id,activated_owner_id,logo_url')
    .eq('public_slug', slug)
    .eq('enabled', true)
    .maybeSingle();
  if (!a) return;
  const [{ data: site }, { data: business }, { data: locations }, { data: merchant }] = await Promise.all([
    c
      .from('cc_sites')
      .select('*')
      .eq('listing', a.listing_id)
      .eq('owner_id', a.activated_owner_id)
      .eq('published', true)
      .maybeSingle(),
    c
      .from('listings')
      .select('name,about,website,address,phone,whatsapp,photo_url,services')
      .eq('id', a.listing_id)
      .eq('owner_id', a.activated_owner_id)
      .eq('status', 'approved')
      .maybeSingle(),
    c
      .from('cc_locations')
      .select('id,listing,name,address,hours,modes,tax,active,revision,catalog')
      .eq('listing', a.listing_id)
      .eq('active', true)
      .order('name'),
    c
      .from('cc_merchants')
      .select('account')
      .eq('owner_id', a.activated_owner_id)
      .eq('live', live())
      .maybeSingle(),
  ]);
  if (!site || !business) return;
  return {
    site,
    business,
    logo: a.logo_url,
    locations: ((locations || []) as Location[]).map((l) => ({
      ...l,
      catalog: l.catalog.filter((i) => i.active),
    })),
    merchant: merchant?.account as string | undefined,
  };
}
export async function websiteFor(id: string) {
  if (!enabled()) return;
  const a = await db()
    ?.from('connect_accounts')
    .select('public_slug')
    .eq('listing_id', id)
    .eq('enabled', true)
    .maybeSingle();
  const slug = a?.data?.public_slug;
  if (slug && (await publicSite(slug))) return '/web/' + slug;
}
export async function stripe(path: string, params?: Record<string, string>, key?: string) {
  if (!accountReady()) throw Error('Stripe no está habilitado');
  const r = await fetch('https://api.stripe.com/v1/' + path, {
    method: params ? 'POST' : 'GET',
    cache: 'no-store',
    headers: {
      Authorization: 'Bearer ' + process.env.STRIPE_SECRET_KEY,
      ...(key ? { 'Idempotency-Key': key } : {}),
    },
    body: params ? new URLSearchParams(params) : undefined,
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw Error('Stripe no pudo completar la operación');
  return await r.json();
}
export async function settle(o: Order, next: string, intent: string | null) {
  const c = db()!;
  const { error, data } = await c.rpc('cc_settle', {
    p_id: o.id,
    p_checkout: o.checkout,
    p_next: next,
    p_intent: intent,
  });
  if (error) throw Error('Error al conciliar la orden');
  if (data && next === 'received')
    await notify(
      o.owner_id,
      'Nueva orden pagada · ' + o.id.slice(0, 8),
      panel + '?listing=' + encodeURIComponent(o.listing) + '&local=' + o.location,
    ).catch(() => {});
}
export async function commerceEvent(
  type: string,
  session: StripeCheckoutSession & { payment_intent?: string; livemode?: boolean },
) {
  const c = db()!;
  const { data } = await c.from('cc_orders').select('*').eq('id', session.metadata?.cc_order).single();
  const o = data as Order;
  if (
    !o ||
    o.checkout !== session.id ||
    session.client_reference_id !== o.id ||
    o.live !== session.livemode ||
    o.total !== session.amount_total ||
    session.currency !== 'usd' ||
    session.metadata?.merchant !== o.destination
  )
    throw Error('La sesión no corresponde a esta orden');
  if (type === 'checkout.session.expired') await settle(o, 'expired', null);
  else if (session.payment_status === 'paid' && session.payment_intent)
    await settle(o, 'received', session.payment_intent);
}
