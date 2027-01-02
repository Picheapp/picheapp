import { NextResponse } from 'next/server';
import { allMapPins } from '@/lib/map-pins';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Todos los puntos del mapa. El CDN guarda la respuesta: muchas visitas hacen una sola lectura cada 10 minutos. */
export async function GET() {
  try {
    return NextResponse.json(await allMapPins(), { headers: { 'cache-control': 'public, max-age=0, s-maxage=600, stale-while-revalidate=3600' } });
  } catch (e) {
    console.error('mapa', e);
    return NextResponse.json({ error: 'No se pudieron cargar las fichas.' }, { status: 503, headers: { 'cache-control': 'no-store' } });
  }
}
