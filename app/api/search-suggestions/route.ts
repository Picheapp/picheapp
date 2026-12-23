import { NextRequest, NextResponse } from 'next/server';
import { catalogQuery, zipCatalogSuggestions } from '@/app/buscar/catalog-query';
import { matchingListingNames, otherCatalogHits } from '@/app/buscar/catalog-data';

export async function GET(req: NextRequest) {
  const q = catalogQuery(req.nextUrl.searchParams.get('q'));
  if (q.length < 2) return NextResponse.json({ items: [] });
  try {
    const [names, more] = await Promise.all([matchingListingNames(q), otherCatalogHits(q, undefined, 4, true)]);
    const items = zipCatalogSuggestions([names, more.events, more.offers, more.market], 8);
    return NextResponse.json({ items }, { headers: { 'Cache-Control': 'public, max-age=30, s-maxage=120' } });
  } catch {
    return NextResponse.json({ items: [] }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
