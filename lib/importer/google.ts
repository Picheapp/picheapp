/** Google Places se consulta en vivo. No se guarda su contenido ni se envía a IA. */
import { db } from '@/lib/auth';
import { clasificarUbicaciones, consultaGoogle, descubrirGoogle } from './reglas';

export const claveGoogle = () => process.env.GOOGLE_PLACES_API_KEY?.trim() ?? '';

export const topeGoogle = () => Math.min(950, Math.max(0, Math.floor(Number(process.env.GOOGLE_TOPE_BUSQUEDAS ?? 950)) || 0));
export async function usoGoogle() {
  const c = db();
  if (!c) return null;
  const mes = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', timeZone: 'America/Los_Angeles' })
    .formatToParts(new Date());
  const periodo = [mes.find((p) => p.type === 'year')?.value, mes.find((p) => p.type === 'month')?.value].join('-');
  const { data, error } = await c.from('api_usage').select('usados').eq('mes', periodo).eq('sku', 'text_search').maybeSingle();
  return error ? null : { usadas: Number(data?.usados ?? 0), tope: topeGoogle() };
}

export async function buscarGoogle(pueblo: string, categoria: string, limite = 15, especifica?: unknown) {
  const key = claveGoogle();
  if (!key) throw new Error('Google Places no está configurado.');
  const c = db();
  if (!c) throw new Error('No se puede verificar la cuota de Google Places.');
  const tope = topeGoogle();
  const { data, error } = await c.rpc('usar_cuota', { p_sku: 'text_search', p_limite: tope });
  if (error) throw new Error('No se pudo verificar la cuota de Google Places. No se hizo la consulta.');
  if (data !== true) throw new Error('Se alcanzó el tope mensual configurado de Google Places.');
  const r = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(12500),
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'places.id,places.displayName,places.attributions' },
    body: JSON.stringify({ textQuery: consultaGoogle(pueblo, categoria, especifica), languageCode: 'es', regionCode: 'PR', pageSize: Math.min(limite, 20) }),
  });
  if (!r.ok) throw new Error(`Google Places no completó la búsqueda (HTTP ${r.status}). Revisa la clave y la configuración del proyecto.`);
  const j = await r.json() as { places?: (Parameters<typeof descubrirGoogle>[0] & { attributions?: { provider?: string; providerUri?: string }[] })[] };
  const resultados = (j.places ?? []).flatMap((p) => {
    const resultado = descubrirGoogle(p);
    return resultado ? [{
      ...resultado,
      atribuciones: (p.attributions ?? []).flatMap((a) => typeof a.provider === 'string' && a.provider.trim() ? [{
        nombre: a.provider.slice(0, 140), url: typeof a.providerUri === 'string' && a.providerUri.startsWith('https://') ? a.providerUri.slice(0, 300) : null,
      }] : []),
    }] : [];
  });
  if (!resultados.length) return [];
  const { data: ids, error: cruceError } = await c.from('listings').select('id,google_place_id')
    .in('google_place_id', resultados.map((p) => p.id)).order('id');
  const byPlace = new Map<string, string>();
  if (!cruceError) for (const row of ids ?? []) {
    if (row.google_place_id && !byPlace.has(row.google_place_id)) byPlace.set(row.google_place_id, row.id);
  }
  return clasificarUbicaciones(resultados, cruceError ? null : [...byPlace.keys()]).map((place) => ({
    ...place, pichea_listing_id: byPlace.get(place.id) ?? null,
  }));

}
