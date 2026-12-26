// Estadísticas de Pichea: visitas, contactos, búsquedas y visitantes.
// Los eventos se guardan en public.pichea_events (solo el servidor la lee; RLS sin políticas).
import { createAdminClient } from '@/lib/supabase/server';

export const ACTION_KINDS = ['call', 'whatsapp', 'message', 'directions', 'web', 'social', 'google', 'booking', 'share'] as const;
export type ActionKind = (typeof ACTION_KINDS)[number];
export const TRACK_KINDS = ['view', 'search', 'query', 'visit', ...ACTION_KINDS] as const;
export type TrackKind = (typeof TRACK_KINDS)[number];

export const ACTION_LABEL: Record<ActionKind, string> = {
  call: 'Llamar',
  whatsapp: 'WhatsApp',
  message: 'Mensaje en Pichea',
  directions: 'Cómo llegar',
  web: 'Página web',
  social: 'Redes sociales',
  google: 'Reseñas en Google',
  booking: 'Reservar',
  share: 'Compartir',
};

export type EventRow = { listing_id: string | null; kind: string; q: string | null; town: string | null; visitor: string | null; user_id: string | null; created_at: string };
export type DayPoint = { day: string; label: string; value: number };

const PR = 'America/Puerto_Rico';
/** Día (YYYY-MM-DD) en hora de Puerto Rico. */
export function prDay(d: Date | string): string {
  return new Date(d).toLocaleDateString('en-CA', { timeZone: PR });
}

export function daysBack(n: number): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(prDay(new Date(Date.now() - i * 864e5)));
  return out;
}

function dayLabel(day: string, n: number) {
  const d = new Date(day + 'T12:00:00');
  if (n <= 7) return d.toLocaleDateString('es-PR', { weekday: 'short' });
  return d.toLocaleDateString('es-PR', { day: 'numeric', month: 'short' });
}

/** Guarda eventos. Si la tabla todavía no existe, no pasa nada. */
export async function recordEvents(rows: Omit<EventRow, 'created_at'>[]) {
  const c = createAdminClient();
  if (!c || !rows.length) return;
  try {
    await c.from('pichea_events').insert(rows);
  } catch {
    /* tabla aún no activada */
  }
}

/** ¿Ya existe la tabla de estadísticas? */
export async function statsReady(): Promise<boolean> {
  const c = createAdminClient();
  if (!c) return false;
  const { error } = await c.from('pichea_events').select('id', { head: true, count: 'exact' }).limit(1);
  return !error;
}

async function fetchEvents(filter: { ids?: string[]; kinds?: string[]; since: string }, max = 50000): Promise<EventRow[] | null> {
  const c = createAdminClient();
  if (!c) return null;
  const out: EventRow[] = [];
  const page = 1000;
  for (let from = 0; from < max; from += page) {
    let q = c.from('pichea_events').select('listing_id,kind,q,town,visitor,user_id,created_at').gte('created_at', filter.since).order('created_at', { ascending: false }).range(from, from + page - 1);
    if (filter.ids) q = q.in('listing_id', filter.ids.length ? filter.ids : ['__none__']);
    if (filter.kinds) q = q.in('kind', filter.kinds);
    const { data, error } = await q;
    if (error) return out.length ? out : null;
    out.push(...((data as EventRow[]) || []));
    if (!data || data.length < page) break;
  }
  return out;
}

function series(rows: EventRow[], days: string[], pick: (r: EventRow) => boolean): DayPoint[] {
  const m = new Map(days.map((d) => [d, 0]));
  for (const r of rows) {
    if (!pick(r)) continue;
    const d = prDay(r.created_at);
    if (m.has(d)) m.set(d, (m.get(d) || 0) + 1);
  }
  return days.map((d) => ({ day: d, label: dayLabel(d, days.length), value: m.get(d) || 0 }));
}

function top(values: (string | null)[], n = 8): { key: string; n: number }[] {
  const m = new Map<string, number>();
  for (const v of values) {
    const k = (v || '').trim().toLowerCase();
    if (!k) continue;
    m.set(k, (m.get(k) || 0) + 1);
  }
  return [...m.entries()].map(([key, n]) => ({ key, n })).sort((a, b) => b.n - a.n).slice(0, n);
}

export type ListingStats = {
  ready: boolean;
  days: number;
  views: DayPoint[];
  contacts: DayPoint[];
  totalViews: number;
  totalContacts: number;
  prevViews: number;
  prevContacts: number;
  visitors: number;
  searches: number;
  actions: { kind: ActionKind; label: string; n: number }[];
  queries: { key: string; n: number }[];
  towns: { key: string; n: number }[];
  byListing: Record<string, { views: number; contacts: number; searches: number }>;
};

const isAction = (k: string) => (ACTION_KINDS as readonly string[]).includes(k);

/** Estadísticas de uno o varios negocios en los últimos `days` días (con el periodo anterior para comparar). */
export async function listingStats(ids: string[], days: number): Promise<ListingStats> {
  const dayList = daysBack(days);
  const since = new Date(Date.now() - days * 2 * 864e5).toISOString();
  const rows = ids.length ? await fetchEvents({ ids, since }) : [];
  const empty: ListingStats = {
    ready: rows !== null,
    days,
    views: series([], dayList, () => false),
    contacts: series([], dayList, () => false),
    totalViews: 0,
    totalContacts: 0,
    prevViews: 0,
    prevContacts: 0,
    visitors: 0,
    searches: 0,
    actions: [],
    queries: [],
    towns: [],
    byListing: {},
  };
  if (!rows) return empty;
  const start = dayList[0];
  const cur = rows.filter((r) => prDay(r.created_at) >= start);
  const prev = rows.filter((r) => prDay(r.created_at) < start);
  const actions = ACTION_KINDS.map((k) => ({ kind: k, label: ACTION_LABEL[k], n: cur.filter((r) => r.kind === k).length })).filter((a) => a.n > 0).sort((a, b) => b.n - a.n);
  const byListing: ListingStats['byListing'] = {};
  for (const id of ids) byListing[id] = { views: 0, contacts: 0, searches: 0 };
  for (const r of cur) {
    const b = r.listing_id ? byListing[r.listing_id] : undefined;
    if (!b) continue;
    if (r.kind === 'view') b.views++;
    else if (r.kind === 'search') b.searches++;
    else if (isAction(r.kind)) b.contacts++;
  }
  const searchRows = cur.filter((r) => r.kind === 'search');
  return {
    ...empty,
    ready: true,
    views: series(cur, dayList, (r) => r.kind === 'view'),
    contacts: series(cur, dayList, (r) => isAction(r.kind)),
    totalViews: cur.filter((r) => r.kind === 'view').length,
    totalContacts: cur.filter((r) => isAction(r.kind)).length,
    prevViews: prev.filter((r) => r.kind === 'view').length,
    prevContacts: prev.filter((r) => isAction(r.kind)).length,
    visitors: new Set(cur.filter((r) => r.kind === 'view' && r.visitor).map((r) => r.visitor)).size,
    searches: searchRows.length,
    actions,
    queries: top(searchRows.map((r) => r.q)),
    towns: top(searchRows.map((r) => r.town)),
    byListing,
  };
}

/** Promedio de visitas y contactos (periodo) de los negocios de una categoría y de un pueblo. */
export async function benchmark(category: string, town: string, days: number) {
  const c = createAdminClient();
  if (!c) return null;
  const [cat, tw] = await Promise.all([
    c.from('listings').select('id').eq('status', 'approved').eq('category', category).limit(400),
    town ? c.from('listings').select('id').eq('status', 'approved').ilike('town', town).limit(400) : Promise.resolve({ data: [] }),
  ]);
  const catIds = ((cat.data as { id: string }[]) || []).map((x) => x.id);
  const townIds = ((tw.data as { id: string }[]) || []).map((x) => x.id);
  const since = new Date(Date.now() - days * 864e5).toISOString();
  const all = [...new Set([...catIds, ...townIds])];
  if (!all.length) return { catAvgViews: 0, catAvgContacts: 0, townAvgViews: 0, townAvgContacts: 0, catN: 0, townN: 0 };
  const rows: EventRow[] = [];
  for (let i = 0; i < all.length; i += 150) {
    const part = await fetchEvents({ ids: all.slice(i, i + 150), kinds: ['view', ...ACTION_KINDS], since }, 20000);
    if (part) rows.push(...part);
  }
  const avg = (ids: string[], pick: (r: EventRow) => boolean) => {
    if (!ids.length) return 0;
    const set = new Set(ids);
    return rows.filter((r) => r.listing_id && set.has(r.listing_id) && pick(r)).length / ids.length;
  };
  return {
    catAvgViews: avg(catIds, (r) => r.kind === 'view'),
    catAvgContacts: avg(catIds, (r) => isAction(r.kind)),
    townAvgViews: avg(townIds, (r) => r.kind === 'view'),
    townAvgContacts: avg(townIds, (r) => isAction(r.kind)),
    catN: catIds.length,
    townN: townIds.length,
  };
}

export type SiteStats = {
  ready: boolean;
  visitsByDay: DayPoint[];
  visitors: number;
  returning: number;
  views: number;
  contacts: number;
  searches: number;
  topQueries: { key: string; n: number }[];
  topListings: { id: string; n: number }[];
  viewsByListing: Record<string, number>;
  towns: { key: string; n: number }[];
};

/** Actividad de todo el sitio para el admin. */
export async function siteStats(days: number): Promise<SiteStats> {
  const dayList = daysBack(days);
  const since = new Date(Date.now() - days * 864e5).toISOString();
  // Separate voluntary research events use a different pseudonym and are not visit traffic.
  const rows = await fetchEvents({ since, kinds: [...TRACK_KINDS] }, 60000);
  if (!rows) return { ready: false, visitsByDay: series([], dayList, () => false), visitors: 0, returning: 0, views: 0, contacts: 0, searches: 0, topQueries: [], topListings: [], viewsByListing: {}, towns: [] };
  const daysByVisitor = new Map<string, Set<string>>();
  for (const r of rows) {
    if (!r.visitor) continue;
    const s = daysByVisitor.get(r.visitor) || new Set<string>();
    s.add(prDay(r.created_at));
    daysByVisitor.set(r.visitor, s);
  }
  const viewsByListing = new Map<string, number>();
  for (const r of rows) if (r.kind === 'view' && r.listing_id) viewsByListing.set(r.listing_id, (viewsByListing.get(r.listing_id) || 0) + 1);
  return {
    ready: true,
    visitsByDay: series(rows, dayList, (r) => r.kind === 'visit'),
    visitors: daysByVisitor.size,
    returning: [...daysByVisitor.values()].filter((s) => s.size > 1).length,
    views: rows.filter((r) => r.kind === 'view').length,
    contacts: rows.filter((r) => isAction(r.kind)).length,
    searches: rows.filter((r) => r.kind === 'query').length,
    topQueries: top(rows.filter((r) => r.kind === 'query').map((r) => r.q), 10),
    topListings: [...viewsByListing.entries()].map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n).slice(0, 10),
    viewsByListing: Object.fromEntries(viewsByListing),
    towns: top(rows.filter((r) => r.kind === 'view' || r.kind === 'query').map((r) => r.town), 10),
  };
}

export function pctChange(now: number, before: number): string | undefined {
  if (!before) return now ? 'nuevo' : undefined;
  const p = Math.round(((now - before) / before) * 100);
  return `${p >= 0 ? '+' : ''}${p}% vs. periodo anterior`;
}
