/**
 * Google Places API (New). Solo corre si existe GOOGLE_PLACES_API_KEY en las variables del sitio.
 * Tope mensual dentro del uso gratis de Google (950 de cada uno al mes), contado en la tabla api_usage.
 * Reglas de Google: el place_id se puede guardar; lo demás que solo trae Google no se copia al directorio.
 */
import { nuevoNegocio, normalizarTelefono, type Negocio } from '@/lib/buscador/tipos';
import { db } from '@/lib/auth';

const TOPES = {
  text_search: Number(process.env.GOOGLE_TOPE_BUSQUEDAS ?? 950),
  place_details: Number(process.env.GOOGLE_TOPE_DETALLES ?? 950),
  photos: Number(process.env.GOOGLE_TOPE_FOTOS ?? 950),
};

export class TopeGratisAlcanzado extends Error {}

async function gastar(sku: keyof typeof TOPES) {
  const c = db();
  if (!c) throw new Error('La base de datos no está conectada.');
  const { data, error } = await c.rpc('usar_cuota', { p_sku: sku, p_limite: TOPES[sku] });
  if (error) throw new Error(`No pude revisar el tope de Google: ${error.message}`);
  if (data !== true) throw new TopeGratisAlcanzado(`Se llegó al uso gratis de Google de este mes (${sku}). Vuelve el día 1.`);
}

const URL_API = 'https://places.googleapis.com/v1';
const CAMPOS = [
  'id', 'displayName', 'formattedAddress', 'location', 'nationalPhoneNumber', 'websiteUri',
  'regularOpeningHours.weekdayDescriptions', 'rating', 'userRatingCount', 'googleMapsUri',
  'primaryType', 'businessStatus', 'photos',
];

export const claveGoogle = () => process.env.GOOGLE_PLACES_API_KEY ?? '';

export type GoogleReview = {
  rating: number | null;
  text: string;
  publishTime: string | null;
  relativePublishTimeDescription: string | null;
  authorName: string;
  authorUri: string | null;
  authorPhotoUri: string | null;
};

export type GooglePlaceReviews = {
  rating: number | null;
  ratingCount: number | null;
  reviews: GoogleReview[];
  mapsUri: string | null;
  reviewsUri: string | null;
};

function trustedGoogleUrl(value: unknown, allowProfilePhoto = false): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return null;
    const host = url.hostname.toLowerCase();
    const googleHost = host === 'google.com' || host.endsWith('.google.com') || host === 'goo.gl' || host.endsWith('.goo.gl');
    const photoHost = allowProfilePhoto && (host === 'googleusercontent.com' || host.endsWith('.googleusercontent.com'));
    return googleHost || photoHost ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function getGoogleReviews(placeId: string): Promise<GooglePlaceReviews> {
  const key = claveGoogle();
  if (!key) throw new Error('Google no está activado (falta GOOGLE_PLACES_API_KEY)');
  if (!/^[A-Za-z0-9_-]{6,255}$/.test(placeId)) throw new Error('Google Place ID inválido');

  await gastar('place_details');
  const response = await fetch(
    `${URL_API}/places/${encodeURIComponent(placeId)}?languageCode=es`,
    {
      headers: {
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'rating,userRatingCount,reviews,reviewSummary.reviewsUri,googleMapsUri',
      },
      cache: 'no-store',
    },
  );
  if (!response.ok) throw new Error(`Google respondió ${response.status}`);

  type PlaceResponse = {
    rating?: number;
    userRatingCount?: number;
    googleMapsUri?: string;
    reviewSummary?: { reviewsUri?: string };
    reviews?: {
      rating?: number;
      text?: { text?: string };
      publishTime?: string;
      relativePublishTimeDescription?: string;
      authorAttribution?: { displayName?: string; uri?: string; photoUri?: string };
    }[];
  };
  const place = (await response.json()) as PlaceResponse;
  return {
    rating: typeof place.rating === 'number' ? place.rating : null,
    ratingCount: typeof place.userRatingCount === 'number' ? place.userRatingCount : null,
    mapsUri: trustedGoogleUrl(place.googleMapsUri),
    reviewsUri: trustedGoogleUrl(place.reviewSummary?.reviewsUri),
    reviews: (place.reviews || []).slice(0, 5).map((review) => ({
      rating: typeof review.rating === 'number' ? review.rating : null,
      text: typeof review.text?.text === 'string' ? review.text.text.slice(0, 2500) : '',
      publishTime: typeof review.publishTime === 'string' ? review.publishTime : null,
      relativePublishTimeDescription: typeof review.relativePublishTimeDescription === 'string' ? review.relativePublishTimeDescription : null,
      authorName: String(review.authorAttribution?.displayName || 'Usuario de Google').slice(0, 120),
      authorUri: trustedGoogleUrl(review.authorAttribution?.uri),
      authorPhotoUri: trustedGoogleUrl(review.authorAttribution?.photoUri, true),
    })),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function aNegocio(p: any, categoria: string, pueblo: string): Negocio {
  const neg = nuevoNegocio(p.displayName?.text ?? '', categoria, pueblo);
  neg.direccion = p.formattedAddress ?? null;
  neg.telefono = normalizarTelefono(p.nationalPhoneNumber);
  neg.sitio_web = p.websiteUri ?? null;
  neg.latitud = p.location?.latitude ?? null;
  neg.longitud = p.location?.longitude ?? null;
  neg.google_place_id = p.id ?? null;
  neg.google_maps_url = p.googleMapsUri ?? null;
  neg.tipo = p.primaryType ?? null;
  neg.horario = (p.regularOpeningHours?.weekdayDescriptions ?? []).join('; ') || null;
  neg.rating = p.rating ?? null;
  neg.cantidad_resenas = p.userRatingCount ?? null;
  neg.estado = p.businessStatus ?? null;
  neg.fuentes.push(`google_places:${p.id}`);
  for (const f of (p.photos ?? []).slice(0, 5)) {
    const autor = f.authorAttributions?.[0] ?? {};
    neg.fotos.push({
      url: `google-photo:${f.name}`, fuente: 'google_places', atribucion: autor.displayName ?? null,
      atribucion_url: autor.uri ?? null, licencia: 'Google Places API (mostrar en vivo con crédito)',
      puede_guardarse: false, nota: 'Se pide a Google al mostrarla; no se guarda.',
    });
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const n = neg as any;
  neg.solo_google = ['nombre', 'direccion', 'telefono', 'sitio_web', 'horario', 'rating', 'cantidad_resenas', 'tipo', 'estado']
    .filter((k) => n[k] != null && n[k] !== '');
  return neg;
}

export async function buscarGoogle(pueblo: string, categoria: string, limite = 20): Promise<Negocio[]> {
  const key = claveGoogle();
  if (!key) throw new Error('Google no está activado (falta GOOGLE_PLACES_API_KEY)');
  const out: Negocio[] = [];
  const body: Record<string, unknown> = {
    textQuery: `${categoria} en ${pueblo}, Puerto Rico`, languageCode: 'es', regionCode: 'PR', pageSize: Math.min(limite, 20),
  };
  while (out.length < limite) {
    await gastar('text_search');
    const r = await fetch(`${URL_API}/places:searchText`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json', 'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': CAMPOS.map((c) => `places.${c}`).join(',') + ',nextPageToken',
      },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw new Error(`Google respondió ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const data = await r.json();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    out.push(...(data.places ?? []).map((p: any) => aNegocio(p, categoria, pueblo)));
    if (!data.nextPageToken) break;
    body.pageToken = data.nextPageToken;
  }
  return out.slice(0, limite);
}

export async function urlFoto(nombreFoto: string, ancho = 800): Promise<string> {
  const key = claveGoogle();
  if (!key) throw new Error('Google no está activado');
  if (!/^places\/[^/]+\/photos\/[^/]+$/.test(nombreFoto)) throw new Error('Foto inválida');
  await gastar('photos');
  const r = await fetch(`${URL_API}/${nombreFoto}/media?maxWidthPx=${Math.min(ancho, 1600)}&skipHttpRedirect=true`, {
    headers: { 'X-Goog-Api-Key': key },
  });
  if (!r.ok) throw new Error(`Google respondió ${r.status}`);
  return (await r.json()).photoUri;
}
