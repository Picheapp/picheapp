import { NextResponse } from 'next/server';
import { getListings } from '@/lib/db';
import { validPoint } from '@/lib/towns';

const km = (a: [number, number], b: [number, number]) => {
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a[0] * Math.PI) / 180) * Math.cos((b[0] * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(x));
};

/** GET /api/near?lat=&lng=: los 12 negocios más cerca. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const rawLat=u.searchParams.get('lat');
  const rawLng=u.searchParams.get('lng');
  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (!rawLat?.trim() || !rawLng?.trim() || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat)>90 || Math.abs(lng)>180) return NextResponse.json([]);
  const all = await getListings();
  const conFoto = u.searchParams.get('foto') === '1';
  const out = all
    .filter((l) => !conFoto || Boolean(l.photo_url))
    .filter((l) => validPoint(l.lat, l.lng))
    .map((l) => ({ ...l, d: km([lat, lng], [l.lat as number, l.lng as number]) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 12);
  return NextResponse.json(out, { headers: { 'cache-control': 'no-store' } });
}
