import { NextResponse } from 'next/server';
import { getListings } from '@/lib/db';
import { categories } from '@/lib/data';
import { TOWNS } from '@/lib/towns';

export const dynamic = 'force-dynamic';

const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const titleCase = (s: string) => s.split(' ').map((w) => w ? w[0].toLocaleUpperCase() + w.slice(1) : w).join(' ');

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (url.searchParams.get('q') || '').replace(/[%,()*]/g, ' ').trim().slice(0, 60);
  if (q.length < 2) return NextResponse.json({ items: [] }, { headers: { 'Cache-Control': 'no-store' } });

  const nq = normalize(q);
  const [listings] = await Promise.all([getListings({ q })]);
  const items: { id: string; label: string; detail: string; href: string; kind: string }[] = [];

  for (const l of listings.slice(0, 4)) {
    items.push({ id: 'listing-' + l.id, label: l.name, detail: [l.type, l.town].filter(Boolean).join(' · '), href: '/negocio/' + encodeURIComponent(l.id), kind: 'Negocio' });
  }
  for (const c of categories.filter((c) => normalize(c.label).includes(nq) || normalize(c.slug).includes(nq)).slice(0, 2)) {
    items.push({ id: 'category-' + c.slug, label: c.label, detail: 'Explorar categoría', href: '/explorar/' + encodeURIComponent(c.slug), kind: 'Categoría' });
  }
  for (const town of Object.keys(TOWNS).filter((town) => normalize(town).includes(nq)).slice(0, 2)) {
    items.push({ id: 'town-' + town, label: titleCase(town), detail: 'Buscar negocios en este pueblo', href: '/buscar?q=' + encodeURIComponent(titleCase(town)), kind: 'Pueblo' });
  }

  return NextResponse.json({ items: items.slice(0, 8) }, { headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=90' } });
}
