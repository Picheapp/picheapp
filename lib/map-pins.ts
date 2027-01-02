import { createClient } from '@supabase/supabase-js';
import { categories } from './data';
import { hasSupabase, SUPABASE_ANON_KEY, SUPABASE_URL } from './supabase/env';
import { PUBLIC_READ_MS, timedFetch } from './supabase/timeout';
import { townCoords, validPoint } from './towns';
import { weekOf, type Week } from './hours';

/** [id, nombre, tipo, pueblo, categoría, lat, lng, aproximado, horario] */
export type CompactPin = [string, string, string, string, string, number, number, 0 | 1, Week | null];
type Row = { id: string; name: string; type: string; town: string; address: string; category: string; lat: number | null; lng: number | null; hours: string | null; week_hours: unknown };

/** Todas las fichas publicadas con un punto en el mapa: el GPS real o, si no hay, el centro del pueblo (aproximado). */
export async function allMapPins(): Promise<CompactPin[]> {
  if (!hasSupabase) return [];
  const c = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: timedFetch(PUBLIC_READ_MS) } });
  const known = new Set(categories.map((x) => x.slug));
  const out: CompactPin[] = [];
  let cursor = '';
  for (;;) {
    const { data, error } = await c.from('listings').select('id,name,type,town,address,category,lat,lng,hours,week_hours')
      .eq('status', 'approved').gt('id', cursor).order('id').limit(1000);
    if (error || !data) throw new Error('allMapPins: ' + (error?.message || 'sin datos'));
    for (const l of data as Row[]) {
      if (!known.has(l.category)) continue;
      const exact = validPoint(l.lat, l.lng);
      const point = exact || townCoords(l.town || '') || townCoords(l.address || '');
      if (point) out.push([l.id, l.name, l.type, l.town, l.category, point[0], point[1], exact ? 0 : 1, weekOf(l)]);
    }
    if (data.length < 1000) return out;
    cursor = data[data.length - 1].id;
  }
}
