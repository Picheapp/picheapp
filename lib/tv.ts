// Pichea TV: entrevistas y podcasts del canal de YouTube de Pichea.
// Los videos se manejan en /admin/tv (tabla tv_videos). Mientras la tabla está vacía, salen los episodios por defecto.
import { createAdminClient } from '@/lib/supabase/server';

export type TvVideo = { id: string; youtube_id: string; url: string; title: string; description: string | null; show?: string | null; listing_id: string | null; featured: boolean; sort: number; listing?: { id: string; name: string; photo_url: string | null } | null };

export const DEFAULT_TV: TvVideo[] = [
  { id: 'def-1', youtube_id: 'kIZj2pjRLM0', url: 'https://youtu.be/kIZj2pjRLM0', title: 'Episodio 1: CEO Podcast', show: 'CEO Podcast', description: null, listing_id: null, featured: true, sort: 0 },
  { id: 'def-2', youtube_id: 'QumiBaSZlrk', url: 'https://youtu.be/QumiBaSZlrk', title: 'Hablando de Negocios Podcast', show: 'Hablando de Negocios', description: null, listing_id: null, featured: true, sort: 1 },
  { id: 'def-3', youtube_id: 'jTgovwi8058', url: 'https://youtu.be/jTgovwi8058', title: 'Hablando de Negocios Podcast', show: 'Hablando de Negocios', description: null, listing_id: null, featured: true, sort: 2 },
];

/** Saca el id de 11 letras de un enlace de YouTube (youtu.be, watch?v=, shorts, embed, live). */
export function youtubeId(url: string | null | undefined): string | null {
  const s = (url || '').trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

/** Enlace limpio, sin el rastreo de compartir (?si=, ?is=). */
export const cleanYoutube = (id: string) => `https://youtu.be/${id}`;
export const ytThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

/** Título del video según YouTube (oEmbed público, sin clave). */
export async function youtubeTitle(id: string): Promise<string | null> {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(cleanYoutube(id))}`, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(5000) });
    if (!r.ok) return null;
    const j = (await r.json()) as { title?: string };
    return j.title?.slice(0, 160) || null;
  } catch {
    return null;
  }
}

type Row = Omit<TvVideo, 'listing'> & { listings?: { id: string; name: string; photo_url: string | null } | null };

/** Videos de Pichea TV. `onlyFeatured` para el slider del inicio; `listingId` para el perfil de un negocio. */
export async function getTvVideos(opts: { onlyFeatured?: boolean; listingId?: string } = {}): Promise<{ videos: TvVideo[]; fromDb: boolean }> {
  const c = createAdminClient();
  if (c) {
    let q = c.from('tv_videos').select('id,youtube_id,url,title,description,show,listing_id,featured,sort,listings(id,name,photo_url)').order('sort').order('created_at', { ascending: false }).limit(40);
    if (opts.onlyFeatured) q = q.eq('featured', true);
    if (opts.listingId) q = q.eq('listing_id', opts.listingId);
    const { data, error } = await q;
    if (!error) {
      const rows = ((data as unknown as Row[]) || []).map(({ listings, ...v }) => ({ ...v, listing: listings || null }));
      // Tabla activada: si está vacía (y no es para un negocio), siguen saliendo los episodios por defecto.
      if (rows.length || opts.listingId) return { videos: rows, fromDb: true };
      const { count } = await c.from('tv_videos').select('id', { count: 'exact', head: true });
      if (count) return { videos: [], fromDb: true };
    }
  }
  return { videos: opts.listingId ? [] : DEFAULT_TV, fromDb: false };
}

/** Agrupa los videos por programa, en el orden en que salen. */
export function byShow(videos: TvVideo[]): { show: string; videos: TvVideo[] }[] {
  const m = new Map<string, TvVideo[]>();
  for (const v of videos) {
    const k = (v.show || '').trim() || 'Entrevistas';
    m.set(k, [...(m.get(k) || []), v]);
  }
  return [...m.entries()].map(([show, vs]) => ({ show, videos: vs }));
}
