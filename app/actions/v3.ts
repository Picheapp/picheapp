'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { audit, db, requireAdmin } from '@/lib/auth';
import { applySchemaV3 } from '@/lib/schema-v3';
import { cleanYoutube, DEFAULT_TV, youtubeId, youtubeTitle } from '@/lib/tv';

const s = (f: FormData, k: string, max = 500) => String(f.get(k) ?? '').trim().slice(0, max);

function back(f: FormData, fallback: string) {
  const b = s(f, 'back', 200);
  return b.startsWith('/admin') ? b : fallback;
}
const withQ = (url: string, q: string) => `${url}${url.includes('?') ? '&' : '?'}${q}`;

/** Crea las tablas nuevas (estadísticas, Pichea TV, noticias). Solo añade; no borra ni cambia datos. */
export async function activateV3(f: FormData) {
  const se = await requireAdmin('/admin/estadisticas');
  const to = back(f, '/admin/estadisticas');
  const err = await applySchemaV3();
  if (err) redirect(withQ(to, `error=${encodeURIComponent(err.slice(0, 160))}`));
  const c = db();
  if (c) {
    const { count } = await c.from('tv_videos').select('id', { count: 'exact', head: true });
    if (!count) await c.from('tv_videos').insert(DEFAULT_TV.map((v) => ({ url: v.url, youtube_id: v.youtube_id, title: v.title, show: v.show || null, featured: true, sort: v.sort })));
  }
  await audit(se.user.email, 'activar Pichea 3 (estadísticas, TV, noticias)');
  revalidatePath('/');
  redirect(withQ(to, 'ok=activado'));
}

/** Busca un negocio por enlace de Pichea, id o nombre. */
async function findListing(text: string): Promise<string | null> {
  const c = db();
  if (!c || !text) return null;
  const m = text.match(/\/negocio\/([^/?#\s]+)/);
  const id = m ? decodeURIComponent(m[1]) : text;
  const { data: byId } = await c.from('listings').select('id').eq('id', id).maybeSingle();
  if (byId) return byId.id as string;
  const safe = text.replace(/[%,()*]/g, ' ').trim().slice(0, 80);
  const { data } = await c.from('listings').select('id').ilike('name', `%${safe}%`).eq('status', 'approved').limit(1);
  return (data as { id: string }[] | null)?.[0]?.id || null;
}

export async function addTvVideo(f: FormData) {
  const se = await requireAdmin('/admin/tv');
  const c = db();
  const yid = youtubeId(s(f, 'url', 300));
  if (!c || !yid) redirect('/admin/tv?error=enlace');
  const listingText = s(f, 'listing', 200);
  const listing_id = listingText ? await findListing(listingText) : null;
  if (listingText && !listing_id) redirect('/admin/tv?error=negocio');
  const title = s(f, 'title', 160) || (await youtubeTitle(yid!)) || 'Entrevista de Pichea TV';
  const { data: first } = await c!.from('tv_videos').select('sort').order('sort').limit(1);
  const sort = ((first as { sort: number }[] | null)?.[0]?.sort ?? 1) - 1;
  const { error } = await c!.from('tv_videos').insert({ url: cleanYoutube(yid!), youtube_id: yid, title, description: s(f, 'description', 500) || null, show: s(f, 'show', 80) || null, listing_id, featured: f.get('featured') === 'on', sort });
  if (error) redirect(`/admin/tv?error=${encodeURIComponent(error.message.slice(0, 120))}`);
  await audit(se.user.email, 'añadir video Pichea TV', yid!);
  revalidatePath('/');
  revalidatePath('/tv');
  redirect('/admin/tv?ok=1');
}

export async function tvAction(f: FormData) {
  const se = await requireAdmin('/admin/tv');
  const c = db();
  if (!c) redirect('/admin/tv');
  const id = s(f, 'id', 60);
  const action = s(f, 'action', 20);
  const { data: v } = await c!.from('tv_videos').select('id,featured,sort').eq('id', id).maybeSingle();
  if (!v) redirect('/admin/tv');
  if (action === 'toggle') await c!.from('tv_videos').update({ featured: !v!.featured }).eq('id', id);
  if (action === 'up' || action === 'down') {
    const { data: all } = await c!.from('tv_videos').select('id,sort').order('sort').order('created_at', { ascending: false });
    const list = (all as { id: string; sort: number }[]) || [];
    const i = list.findIndex((x) => x.id === id);
    const j = action === 'up' ? i - 1 : i + 1;
    if (i >= 0 && j >= 0 && j < list.length) {
      [list[i], list[j]] = [list[j], list[i]];
      await Promise.all(list.map((x, k) => c!.from('tv_videos').update({ sort: k }).eq('id', x.id)));
    }
  }
  if (action === 'listing') {
    const text = s(f, 'listing', 200);
    const lid = text ? await findListing(text) : null;
    if (text && !lid) redirect('/admin/tv?error=negocio');
    await c!.from('tv_videos').update({ listing_id: lid }).eq('id', id);
  }
  if (action === 'show') await c!.from('tv_videos').update({ show: s(f, 'show', 80) || null }).eq('id', id);
  if (action === 'delete') await c!.from('tv_videos').delete().eq('id', id);
  await audit(se.user.email, `Pichea TV: ${action}`, id);
  revalidatePath('/');
  revalidatePath('/tv');
  redirect('/admin/tv?ok=1');
}
