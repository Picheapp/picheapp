import type { MetadataRoute } from 'next';
import { getListings } from '@/lib/db';
import { categories } from '@/lib/data';
import { TOWNS, townSlug } from '@/lib/towns';
import { siteUrl } from '@/lib/stripe';
import { guidePaths } from '@/lib/editorial-guides';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const listings = await getListings();
  const statics = ['', '/explorar', '/market', '/clasificados', '/tareas', '/eventos', '/mapa', '/tv', '/planes', '/publicar', '/ofertas', ...Object.values(guidePaths)];
  return [
    ...statics.map((p) => ({ url: `${base}${p}`, changeFrequency: 'daily' as const, priority: p === '' ? 1 : 0.7 })),
    ...categories.map((c) => ({ url: `${base}/explorar/${c.slug}`, changeFrequency: 'weekly' as const, priority: 0.6 })),
    ...Object.keys(TOWNS).map((t) => ({ url: `${base}/pueblo/${townSlug(t)}`, changeFrequency: 'weekly' as const, priority: 0.5 })),
    ...listings.map((l) => ({ url: `${base}/negocio/${l.id}`, changeFrequency: 'weekly' as const, priority: 0.8 })),
  ];
}
