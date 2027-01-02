import type { DbListing, Rating } from './db';
import { FEATURES } from './features';
import { openState, weekOf } from './hours';
import { townCoords, validPoint } from './towns';

/** Parámetros de búsqueda que entienden las listas de negocios. */
export type FilterParams = {
  ab?: string; // abierto ahora
  v?: string; // verificados
  r?: string; // con reservas
  f?: string; // con fotos
  e?: string; // estrellas mínimas
  amen?: string; // característica indicada por el negocio
  pmin?: string;
  pmax?: string;
  lat?: string;
  lng?: string;
  km?: string; // radio
  o?: string; // orden
  p?: string; // página
};

export const FILTER_KEYS: (keyof FilterParams)[] = ['ab', 'v', 'r', 'f', 'e', 'amen', 'pmin', 'pmax', 'lat', 'lng', 'km', 'o', 'p'];
export const PAGE_SIZE = 100;

export type Hit = { l: DbListing; rating?: Rating; km: number | null; coords: [number, number] | null };

export function coordsOf(l: DbListing): [number, number] | null {
  const exact = validPoint(l.lat, l.lng);
  if (exact) return exact;
  // Sin coordenadas GPS, mantener el pin en el centro del pueblo.
  // No aplicar jitter: desplazaba los negocios cientos de metros y falseaba su ubicación.
  return townCoords(l.town) || townCoords(l.address || '');
}

export function distanceKm(a: [number, number], b: [number, number]) {
  const R = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a[0] * Math.PI) / 180) * Math.cos((b[0] * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

const num = (s?: string) => (s && !Number.isNaN(Number(s)) ? Number(s) : null);
const priceOf = (l: DbListing) => {
  const p = l.price_from ?? l.price_day;
  return p == null ? null : Number(p);
};

export function myPoint(sp: FilterParams): [number, number] | null {
  const lat = num(sp.lat);
  const lng = num(sp.lng);
  if (lat == null || lng == null || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return [lat, lng];
}

/** Aplica filtros y orden. Devuelve todos los resultados (sin paginar). */
export function applyFilters(list: DbListing[], ratings: Record<string, Rating>, sp: FilterParams, now = new Date()): Hit[] {
  const me = myPoint(sp);
  const radius = num(sp.km);
  const minStars = num(sp.e);
  const pmin = num(sp.pmin);
  const pmax = num(sp.pmax);

  let hits: Hit[] = list.map((l) => {
    const coords = coordsOf(l);
    return { l, rating: ratings[l.id], coords, km: me && coords ? distanceKm(me, coords) : null };
  });

  if (sp.ab) hits = hits.filter((h) => openState(weekOf(h.l), now)?.open);
  if (sp.v) hits = hits.filter((h) => h.l.verified);
  if (sp.r) hits = hits.filter((h) => h.l.bookable);
  if (sp.f) hits = hits.filter((h) => h.l.photo_url || (h.l.gallery && h.l.gallery.length));
  if (sp.amen && FEATURES.some(f => f.slug === sp.amen)) hits = hits.filter(h => h.l.features?.includes(sp.amen!));
  if (minStars) hits = hits.filter((h) => (h.rating?.avg || 0) >= minStars);
  if (pmin != null) hits = hits.filter((h) => (priceOf(h.l) ?? -1) >= pmin);
  if (pmax != null) hits = hits.filter((h) => {
    const p = priceOf(h.l);
    return p != null && p <= pmax;
  });
  if (me && radius) hits = hits.filter((h) => h.km != null && h.km <= radius);

  // Por defecto, los negocios con foto salen primero (orden estable).
  hits = [...hits].sort((a, b) => Number(Boolean(b.l.photo_url)) - Number(Boolean(a.l.photo_url)));
  const order = sp.o || (me ? 'distancia' : '');
  const by = (f: (h: Hit) => number) => [...hits].sort((a, b) => f(a) - f(b));
  if (order === 'distancia') hits = by((h) => h.km ?? 9e9);
  if (order === 'estrellas') hits = by((h) => -((h.rating?.avg || 0) * 1000 + (h.rating?.count || 0)));
  if (order === 'destacados') hits = by((h) => -((h.l.plan && h.l.plan !== 'free' ? 2 : 0) + (h.l.featured ? 1 : 0)));
  if (order === 'precio') hits = by((h) => priceOf(h.l) ?? 9e9);
  if (order === 'vistos') hits = by((h) => -(h.l.views || 0));
  if (order === 'nombre') hits = [...hits].sort((a, b) => a.l.name.localeCompare(b.l.name, 'es'));
  return hits;
}

/** Cuántos filtros hay puestos (sin contar orden ni página). */
export function activeCount(sp: FilterParams) {
  return (['ab', 'v', 'r', 'f', 'e', 'amen', 'pmin', 'pmax', 'lat'] as const).filter((k) => sp[k]).length;
}
