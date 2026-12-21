/** Google Places se consulta en vivo. No se guarda su contenido ni se envía a IA. */
import { db } from '@/lib/auth';
import { descubrirGoogle } from './reglas';

export const claveGoogle = () => process.env.GOOGLE_PLACES_API_KEY?.trim() ?? '';

export async function buscarGoogle(pueblo: string, categoria: string, limite = 15) {
  const key = claveGoogle();
  if (!key) throw new Error('Google Places no está configurado.');
  const c = db();
  if (!c) throw new Error('No se puede verificar la cuota de Google Places.');
  const tope = Math.min(950, Math.max(0, Math.floor(Number(process.env.GOOGLE_TOPE_BUSQUEDAS ?? 950)) || 0));
  const { data, error } = await c.rpc('usar_cuota', { p_sku: 'text_search', p_limite: tope });
  if (error) throw new Error('No se pudo verificar la cuota de Google Places. No se hizo la consulta.');
  if (data !== true) throw new Error('Se alcanzó el tope mensual configurado de Google Places.');
  const r = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(12500),
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'places.id,places.displayName' },
    body: JSON.stringify({ textQuery: `${categoria} en ${pueblo}, Puerto Rico`, languageCode: 'es', regionCode: 'PR', pageSize: Math.min(limite, 20) }),
  });
  if (!r.ok) throw new Error(`Google Places no completó la búsqueda (HTTP ${r.status}). Revisa la clave y la configuración del proyecto.`);
  const j = await r.json() as { places?: Parameters<typeof descubrirGoogle>[0][] };
  return (j.places ?? []).map(descubrirGoogle).filter((p) => p !== null);
}
