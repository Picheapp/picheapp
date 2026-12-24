'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { audit, db, requireAdmin } from '@/lib/auth';
import { runNewsBot, slugify, TOPICS } from '@/lib/news';

const s = (f: FormData, k: string, max = 500) => String(f.get(k) ?? '').trim().slice(0, max);
const url = (v: string) => (/^https:\/\/[^\s]+$/i.test(v) ? v : null);

function done(q: string) {
  revalidatePath('/');
  revalidatePath('/noticias');
  redirect(`/admin/noticias?${q}`);
}

export async function newsBotNow() {
  const se = await requireAdmin('/admin/noticias');
  const r = await runNewsBot();
  await audit(se.user.email, 'bot de noticias', `${r.created} nuevas`);
  const bad = r.feeds.filter((f) => f.error || !f.items).map((f) => new URL(f.url).hostname.replace(/^www\./, ''));
  done(`bot=${r.created}&descartadas=${r.aiFailed}&repetidas=${r.skipped}${bad.length ? `&fallaron=${encodeURIComponent(bad.join(', '))}` : ''}`);
}

export async function savePost(f: FormData) {
  const se = await requireAdmin('/admin/noticias');
  const c = db();
  if (!c) redirect('/admin/noticias');
  const id = s(f, 'id', 60);
  const title = s(f, 'title', 160);
  if (!title) redirect('/admin/noticias?error=titulo');
  const topic = TOPICS[s(f, 'topic', 30)] ? s(f, 'topic', 30) : null;
  const fields = {
    title,
    summary: s(f, 'summary', 600),
    body: s(f, 'body', 8000),
    topic,
    image_url: url(s(f, 'image_url', 500)),
    image_credit: s(f, 'image_credit', 120) || null,
    source_name: s(f, 'source_name', 80) || null,
    source_url: url(s(f, 'source_url', 500)),
    listing_id: s(f, 'listing_id', 100) || null,
  };
  const publish = s(f, 'publish', 10) === '1';
  if (id) {
    const { data: current, error: lookupError } = await c!.from('posts').select('kind,status').eq('id', id).maybeSingle();
    if (lookupError || !current) redirect('/admin/noticias?error=nota-no-disponible');
    if (current.kind === 'noticia' && publish && current.status !== 'approved') redirect('/admin/noticias?error=usar-publicador');
    if (current.kind === 'noticia' && current.status === 'approved' && !fields.image_url) redirect('/admin/noticias?error=falta-portada');
    const { error } = await c!.from('posts').update({ ...fields, ...(publish && current.status !== 'approved' ? { status: 'approved', published_at: new Date().toISOString() } : {}) }).eq('id', id);
    if (error) redirect(`/admin/noticias?error=${encodeURIComponent(error.message.slice(0, 120))}`);
  } else {
    const { error } = await c!.from('posts').insert({ ...fields, slug: slugify(title), kind: 'blog', author: se.name, status: publish ? 'approved' : 'pending', published_at: publish ? new Date().toISOString() : null });
    if (error) redirect(`/admin/noticias?error=${encodeURIComponent(error.message.slice(0, 120))}`);
  }
  await audit(se.user.email, publish ? 'publicar nota' : 'guardar nota', title);
  done('ok=1');
}

export async function postAction(f: FormData) {
  const se = await requireAdmin('/admin/noticias');
  const c = db();
  if (!c) redirect('/admin/noticias');
  const id = s(f, 'id', 60);
  const action = s(f, 'action', 20);
  if (action === 'approve') {
    const { data, error } = await c!.from('posts').update({ status: 'approved', published_at: new Date().toISOString() })
      .eq('id', id).eq('kind', 'blog').neq('status', 'approved').select('id').maybeSingle();
    if (error) redirect('/admin/noticias?error=nota-no-disponible');
    if (!data) redirect('/admin/noticias?error=usar-publicador');
  }
  if (action === 'reject') await c!.from('posts').update({ status: 'rejected' }).eq('id', id);
  if (action === 'unpublish') await c!.from('posts').update({ status: 'pending' }).eq('id', id);
  if (action === 'delete') await c!.from('posts').delete().eq('id', id);
  await audit(se.user.email, `nota: ${action}`, id);
  done('ok=1');
}

export async function saveFeeds(f: FormData) {
  const se = await requireAdmin('/admin/noticias');
  const c = db();
  const list = s(f, 'feeds', 4000)
    .split(/\s+/)
    .filter((u) => /^https?:\/\/\S+$/.test(u))
    .slice(0, 15);
  if (c) await c.from('settings').upsert({ key: 'news_feeds', value: list.join('\n') });
  await audit(se.user.email, 'fuentes de noticias', `${list.length}`);
  done('ok=1');
}
