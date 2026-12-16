import { createAdminClient } from '@/lib/supabase/server';

export type Ad = { id: string; listing_id: string; headline: string; image_url: string | null; keywords: string | null; name: string; photo: string | null };

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Campañas activas para un lugar (home o búsqueda). En búsqueda, solo las que casan con las palabras clave. */
export async function activeAds(placement: 'home' | 'search', q?: string, limit = 3): Promise<Ad[]> {
  const c = createAdminClient();
  if (!c) return [];
  const today = new Date().toISOString().slice(0, 10);
  const { data } = await c
    .from('ad_campaigns')
    .select('id,listing_id,headline,image_url,keywords,ends,listings(name,photo_url)')
    .eq('status', 'active')
    .eq('placement', placement)
    .gte('ends', today)
    .limit(30);
  let ads: Ad[] = ((data as unknown as (Ad & { listings: { name: string; photo_url: string | null } | null })[]) || []).map((a) => ({
    id: a.id,
    listing_id: a.listing_id,
    headline: a.headline,
    image_url: a.image_url,
    keywords: a.keywords,
    name: a.listings?.name || '',
    photo: a.listings?.photo_url || null,
  }));
  if (placement === 'search') {
    const nq = norm(q || '');
    if (!nq) return [];
    ads = ads.filter((a) => {
      const kws = norm(`${a.keywords || ''},${a.name}`).split(/[,\s]+/).filter((k) => k.length > 2);
      return kws.some((k) => nq.includes(k));
    });
  }
  // rotación simple
  return ads.sort(() => Math.random() - 0.5).slice(0, limit);
}
