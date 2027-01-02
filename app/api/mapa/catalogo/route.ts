import { NextResponse } from 'next/server';
import { getMapCatalogPage } from '@/app/mapa/map-data';

export async function GET(request: Request) {
  const after = new URL(request.url).searchParams.get('after') || '';
  if (after.length > 200 || /[\u0000-\u001f]/.test(after)) return NextResponse.json({ error: 'Cursor no válido' }, { status: 400 });
  try {
    const data = await getMapCatalogPage(after);
    return NextResponse.json(data, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } });
  } catch (error) {
    console.error('map catalog', error);
    return NextResponse.json({ error: 'No se pudo cargar esta página del mapa' }, { status: 503 });
  }
}
