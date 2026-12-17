import { NextResponse } from 'next/server';
import { getGoogleReviews, TopeGratisAlcanzado } from '@/lib/importer/google';
import { getListing } from '@/lib/db';

export const dynamic = 'force-dynamic';

function reply(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store, private', 'X-Content-Type-Options': 'nosniff' },
  });
}

export async function GET(req: Request) {
  const listingId = new URL(req.url).searchParams.get('listing')?.trim().slice(0, 100);
  if (!listingId) return reply({ error: 'Falta el negocio.' }, 400);

  const listing = await getListing(listingId);
  if (!listing) return reply({ error: 'No encontramos este negocio.' }, 404);
  if (!listing.google_place_id) return reply({ error: 'Este negocio todavía no tiene conexión con Google.' }, 404);

  try {
    return reply(await getGoogleReviews(listing.google_place_id));
  } catch (error) {
    if (error instanceof TopeGratisAlcanzado) {
      return reply({ error: 'Llegamos al límite mensual de consultas de Google. Intenta más tarde.' }, 429);
    }
    if (error instanceof Error && error.message.includes('falta GOOGLE_PLACES_API_KEY')) {
      return reply({ error: 'La conexión de reseñas de Google no está configurada.' }, 503);
    }
    console.error('[google-reviews] request failed:', error instanceof Error ? error.message : 'unknown error');
    return reply({ error: 'No se pudieron cargar las reseñas de Google. Intenta más tarde.' }, 502);
  }
}
