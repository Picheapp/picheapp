import type { MetadataRoute } from 'next';
import { getListings } from '@/lib/db';
import { categories } from '@/lib/data';
import { TOWNS, townSlug } from '@/lib/towns';
import { publicUrl, siteSections } from '@/lib/public-sections';
import { guidePaths } from '@/lib/editorial-guides';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const listings = await getListings();
  const statics = ['/', '/explorar', '/market', '/clasificados', '/tareas', '/eventos', '/mapa', '/links', '/tv', '/planes', '/tarjeta-digital', '/ai-business', '/publicar', '/ofertas', ...Object.values(guidePaths), ...siteSections.map(s => s.path)].filter(p => !categories.some(c => p === `/explorar/${c.slug}`));
  return [
    ...Array.from(new Set(statics)).map((p) => ({ url: publicUrl(p), changeFrequency: 'daily' as const, priority: p === '/' ? 1 : 0.7 })),
    ...categories.map((c) => ({ url: publicUrl(`/explorar/${c.slug}`), changeFrequency: 'weekly' as const, priority: 0.6 })),
    ...Object.keys(TOWNS).map((t) => ({ url: publicUrl(`/pueblo/${townSlug(t)}`), changeFrequency: 'weekly' as const, priority: 0.5 })),
    ...listings.map((l) => ({ url: publicUrl(`/negocio/${encodeURIComponent(l.id)}`), changeFrequency: 'weekly' as const, priority: 0.8 })),
  ];
}
