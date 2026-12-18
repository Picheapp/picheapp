import { cache } from 'react';
import { createAdminClient } from '@/lib/supabase/server';
import { exhausted, type FormatKey } from '@/lib/adFormats';

export type Ad = {
  id: string;
  listing_id: string;
  headline: string;
  sub: string | null;
  image_url: string | null;
  keywords: string | null;
  name: string;
  photo: string | null;
  category: string | null;
  format: FormatKey;
  model: string;
  cta: string;
};

type Row = {
  id: string;
  listing_id: string;
  placement: string;
  headline: string;
  image_url: string | null;
  keywords: string | null;
  ends: string;
  budget: number;
  views: number;
  clicks: number;
  format?: string | null;
  model?: string | null;
  rate?: number | null;
  cta?: string | null;
  sub?: string | null;
  wa_clicks?: number | null;
  leads?: number | null;
  listings: { name: string; photo_url: string | null; category: string | null } | null;
};

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Todas las campañas activas, una sola vez por visita a la página. Funciona con o sin las columnas nuevas. */
export const liveAds = cache(async (): Promise<Ad[]> => {
  const c = createAdminClient();
  if (!c) return [];
  const today = new Date().toISOString().slice(0, 10);
  const base = 'id,listing_id,placement,headline,image_url,keywords,ends,budget,views,clicks,listings(name,photo_url,category)';
  const q = (cols: string) => c.from('ad_campaigns').select(cols).eq('status', 'active').gte('ends', today).limit(200) as unknown as Promise<{ data: unknown; error: unknown }>;
  let { data, error } = await q(`${base},format,model,rate,cta,sub,wa_clicks,leads`);
  if (error) ({ data, error } = await q(base));
  if (error) return [];
  return ((data as unknown as Row[]) || [])
    .filter((a) => !exhausted(a))
    .map((a) => ({
      id: a.id,
      listing_id: a.listing_id,
      headline: a.headline,
      sub: a.sub || null,
      image_url: a.image_url,
      keywords: a.keywords,
      name: a.listings?.name || '',
      photo: a.listings?.photo_url || null,
      category: a.listings?.category || null,
      format: (a.format || (a.placement === 'search' ? 'search' : 'home')) as FormatKey,
      model: a.model || 'day',
      cta: a.cta || (a.model === 'wa' ? 'whatsapp' : a.model === 'lead' ? 'lead' : 'visit'),
    }));
});

function shuffle<T>(xs: T[]) {
  return xs.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
}

/** Campañas activas para un lugar. En búsqueda, solo las que casan con las palabras clave; en perfiles, las de la misma categoría. */
export async function activeAds(placement: FormatKey, q?: string, limit = 3, opts: { category?: string | null; exclude?: string } = {}): Promise<Ad[]> {
  const all = await liveAds();
  let ads = all.filter((a) => a.format === placement);
  // Los anuncios del inicio también rotan en el banner de sección, como antes.
  if (placement === 'page') ads = ads.concat(all.filter((a) => a.format === 'home'));
  if (placement === 'search') {
    const nq = norm(q || '');
    if (!nq) return [];
    ads = ads.filter((a) => {
      const kws = norm(`${a.keywords || ''},${a.name}`).split(/[,\s]+/).filter((k) => k.length > 2);
      return kws.some((k) => nq.includes(k));
    });
  }
  if (placement === 'listing') {
    ads = ads.filter((a) => a.listing_id !== opts.exclude);
    const same = ads.filter((a) => opts.category && a.category === opts.category);
    ads = same.length ? same : ads;
  }
  return shuffle(ads).slice(0, limit);
}

/** A dónde lleva el anuncio cuando lo tocan. El clic se cuenta en /api/ad. */
export const adHref = (a: Pick<Ad, 'id' | 'cta'>) => (a.cta === 'whatsapp' ? `/api/ad?w=${a.id}` : a.cta === 'lead' ? `/api/ad?l=${a.id}` : `/api/ad?c=${a.id}`);

/** True cuando ya existen las columnas nuevas de anuncios (botón Activar en el admin). */
export async function adsReady(): Promise<boolean> {
  const c = createAdminClient();
  if (!c) return false;
  const { error } = await c.from('ad_campaigns').select('format,model,wa_clicks,leads').limit(1);
  if (error) return false;
  const { error: e2 } = await c.from('ad_leads').select('id').limit(1);
  return !e2;
}
