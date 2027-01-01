import type { MetadataRoute } from 'next';
import { getListings } from '@/lib/db';
import { categories } from '@/lib/data';
import { TOWNS, townSlug } from '@/lib/towns';
import { publicUrl, siteSections } from '@/lib/public-sections';
import { guidePaths } from '@/lib/editorial-guides';
import { events as editorialEvents } from '@/app/cartelera/events';
import { isListingAlias } from '@/lib/listing-aliases';
import { createAdminClient } from '@/lib/supabase/server';

export const revalidate = 3600;

const stamp = (value?: string | null) => {
  const t = value ? Date.parse(value) : NaN;
  return Number.isFinite(t) ? new Date(t) : new Date();
};

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const listings = await getListings({ mergeDuplicates: true });
  const statics = [
    '/',
    '/explorar',
    '/market',
    '/clasificados',
    '/tareas',
    '/eventos',
    '/cartelera',
    '/mapa',
    '/links',
    '/tv',
    '/planes',
    '/tarjeta-digital',
    '/ai-business',
    '/publicar',
    '/ofertas',
    '/noticias',
    '/privacidad',
    '/terminos',
    '/contacto',
    '/sobre-nosotros',
    ...Object.values(guidePaths),
    ...siteSections.map((s) => s.path),
  ].filter((p) => !categories.some((c) => p === `/explorar/${c.slug}`));

  const admin = createAdminClient();
  const news = admin
    ? ((await admin.from('posts').select('slug,published_at,created_at').eq('status', 'approved').limit(2000)).data as { slug: string; published_at: string | null; created_at: string }[] | null) || []
    : [];
  const nativeEvents = admin
    ? ((await admin.from('events').select('id,starts_at,created_at').eq('status', 'approved').limit(2000)).data as { id: string; starts_at: string | null; created_at?: string | null }[] | null) || []
    : [];

  return [
    ...Array.from(new Set(statics)).map((p) => ({
      url: publicUrl(p),
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: p === '/' ? 1 : 0.7,
    })),
    ...categories.map((c) => ({ url: publicUrl(`/explorar/${c.slug}`), lastModified: new Date(), changeFrequency: 'weekly' as const, priority: 0.6 })),
    ...Object.keys(TOWNS).map((t) => ({ url: publicUrl(`/pueblo/${townSlug(t)}`), lastModified: new Date(), changeFrequency: 'weekly' as const, priority: 0.5 })),
    ...listings
      .filter((l) => !isListingAlias(l.id))
      .map((l) => ({ url: publicUrl(`/negocio/${encodeURIComponent(l.id)}`), lastModified: new Date(), changeFrequency: 'weekly' as const, priority: 0.8 })),
    ...news.map((p) => ({
      url: publicUrl(`/noticias/${encodeURIComponent(p.slug)}`),
      lastModified: stamp(p.published_at || p.created_at),
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })),
    ...editorialEvents.map((e) => ({
      url: publicUrl(`/cartelera/${encodeURIComponent(e.slug)}`),
      lastModified: stamp(e.startsAt),
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })),
    ...nativeEvents.map((e) => ({
      url: publicUrl(`/eventos/${encodeURIComponent(e.id)}`),
      lastModified: stamp(e.created_at || e.starts_at),
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })),
  ];
}
