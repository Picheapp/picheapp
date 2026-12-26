import { NextResponse } from 'next/server';
import { getListings } from '@/lib/db';
import { isPuertoRicoPoint } from '@/lib/nearby-location';

const km = (a: [number, number], b: [number, number]) => {
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a[0] * Math.PI) / 180) * Math.cos((b[0] * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(x));
};

/** GET /api/near?lat=&lng=: hasta 12 negocios en un radio de 25 km. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const lat = Number(u.searchParams.get('lat'));
  const lng = Number(u.searchParams.get('lng'));
  if (!isPuertoRicoPoint(lat, lng)) return NextResponse.json([]);
  const all = await getListings();
  const conFoto = u.searchParams.get('foto') === '1';
  const out = all
    .filter((l) => !conFoto || Boolean(l.photo_url))
    .filter((l) => typeof l.lat === 'number' && typeof l.lng === 'number')
    .map((l) => ({ ...l, d: km([lat, lng], [l.lat as number, l.lng as number]) }))
    .filter(l => l.d <= 25)
    .sort((a, b) => a.d - b.d)
    .slice(0, 12);
  return NextResponse.json(out, { headers: { 'cache-control': 'no-store' } });
}
