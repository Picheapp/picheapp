// Noticias y blog de Pichea.
// El bot lee los RSS de medios de Puerto Rico, escribe un resumen propio con Pichea AI y cita la fuente con su enlace.
// No copia el artículo ni usa las fotos del medio: cada noticia lleva una portada de Pichea. Todo entra como pendiente.
import * as cheerio from 'cheerio';
import { createAdminClient } from '@/lib/supabase/server';
import { aiChat, aiJson } from '@/lib/ai';
import { traer } from '@/lib/buscador/red';

export type Post = {
  id: string;
  slug: string;
  kind: 'noticia' | 'blog';
  title: string;
  summary: string;
  body: string;
  topic: string | null;
  image_url: string | null;
  image_credit: string | null;
  source_name: string | null;
  source_url: string | null;
  listing_id: string | null;
  status: 'pending' | 'approved' | 'rejected';
  author: string | null;
  published_at: string | null;
  created_at: string;
};

export const TOPICS: Record<string, { label: string; color: string; emoji: string }> = {
  'ultima-hora': { label: 'Última hora', color: '#DC2626', emoji: '🚨' },
  'puerto-rico': { label: 'Puerto Rico', color: '#2563EB', emoji: '🇵🇷' },
  internacionales: { label: 'Internacionales', color: '#1E3A8A', emoji: '🌎' },
  negocios: { label: 'Economía y negocios', color: '#15803D', emoji: '💼' },
  tecnologia: { label: 'Tecnología e IA', color: '#0891B2', emoji: '💻' },
  entretenimiento: { label: 'Entretenimiento', color: '#DB2777', emoji: '🎬' },
  deportes: { label: 'Deportes', color: '#EA580C', emoji: '⚾' },
  gobierno: { label: 'Gobierno y política', color: '#4B5563', emoji: '🏛️' },
  eventos: { label: 'Eventos y cultura', color: '#7C3AED', emoji: '🎨' },
  clima: { label: 'El tiempo', color: '#0369A1', emoji: '🌤️' },
  turismo: { label: 'Turismo', color: '#0F766E', emoji: '🏝️' },
  gastronomia: { label: 'Gastronomía', color: '#B45309', emoji: '🍽️' },
  comunidad: { label: 'Comunidad', color: '#BE185D', emoji: '🤝' },
};
export const topicOf = (t: string | null | undefined) => TOPICS[t || ''] || { label: 'Puerto Rico', color: '#F52235', emoji: '🇵🇷' };

export const DEFAULT_FEEDS = [
  'https://newsismybusiness.com/feed/',
  'https://sincomillas.com/feed/',
  'https://www.elnuevodia.com/arc/outboundfeeds/rss/?outputType=xml',
  'https://www.primerahora.com/arc/outboundfeeds/rss/?outputType=xml',
  'https://www.metro.pr/arc/outboundfeeds/rss/?outputType=xml',
  'https://www.noticel.com/arc/outboundfeeds/rss/?outputType=xml',
  'https://www.elvocero.com/search/?f=rss&t=article&l=25',
];

const POST_COLS = 'id,slug,kind,title,summary,body,topic,image_url,image_credit,source_name,source_url,listing_id,status,author,published_at,created_at';

export async function getPosts(opts: { status?: string; limit?: number; topic?: string; kind?: string } = {}): Promise<{ posts: Post[]; ready: boolean }> {
  const c = createAdminClient();
  if (!c) return { posts: [], ready: false };
  let q = c.from('posts').select(POST_COLS).limit(opts.limit ?? 30);
  q = opts.status ? q.eq('status', opts.status) : q;
  if (opts.topic) q = q.eq('topic', opts.topic);
  if (opts.kind) q = q.eq('kind', opts.kind);
  q = opts.status === 'approved' ? q.order('published_at', { ascending: false }) : q.order('created_at', { ascending: false });
  const { data, error } = await q;
  if (error) return { posts: [], ready: false };
  return { posts: (data as Post[]) || [], ready: true };
}

export async function getPost(slug: string): Promise<Post | null> {
  const c = createAdminClient();
  if (!c) return null;
  const { data } = await c.from('posts').select(POST_COLS).eq('slug', slug).maybeSingle();
  return (data as Post) || null;
}

export function slugify(t: string) {
  const base = t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 70);
  return `${base || 'nota'}-${Date.now().toString(36).slice(-5)}`;
}

type Item = { title: string; link: string; description: string; date: string | null; source: string };

/** Lee un RSS o Atom y devuelve sus artículos. */
export async function readFeed(url: string): Promise<{ items: Item[]; error?: string }> {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'PicheaNoticias/1.0 (+https://picheapp.com)', Accept: 'application/rss+xml, application/xml, text/xml' }, signal: AbortSignal.timeout(15000), cache: 'no-store' });
    if (!r.ok) return { items: [], error: `HTTP ${r.status}` };
    const $ = cheerio.load(await r.text(), { xmlMode: true });
    const channel = $('channel > title').first().text().trim() || $('feed > title').first().text().trim() || new URL(url).hostname.replace(/^www\./, '');
    const items: Item[] = [];
    $('item, entry').each((_, el) => {
      const e = $(el);
      const link = e.find('link').first().attr('href') || e.find('link').first().text().trim() || e.find('guid').first().text().trim();
      const title = e.find('title').first().text().trim();
      if (!title || !/^https?:\/\//.test(link)) return;
      const desc = cheerio.load(e.find('description').first().text() || e.find('summary').first().text() || '').text().replace(/\s+/g, ' ').trim();
      items.push({ title, link, description: desc.slice(0, 600), date: e.find('pubDate, published, updated').first().text().trim() || null, source: channel });
    });
    return { items: items.slice(0, 25) };
  } catch (e) {
    return { items: [], error: e instanceof Error ? e.message : 'error' };
  }
}

/** Texto del artículo (solo para que Pichea AI lo entienda; no se guarda ni se publica). */
async function articleText(url: string): Promise<string> {
  try {
    const r = await traer(url);
    if (!r.ok) return '';
    const $ = cheerio.load(await r.text());
    const ps = $('article p, main p, .article-body p, .entry-content p').map((_, p) => $(p).text().trim()).get().filter((t) => t.length > 40);
    return ps.join('\n').slice(0, 5000);
  } catch {
    return '';
  }
}

type AiPost = { relevante?: boolean; titulo?: string; resumen?: string; explicacion?: string; tema?: string };

/** Escribe la noticia con palabras propias. Devuelve null si no es de Puerto Rico o no se pudo. */
async function writePost(it: Item, text: string): Promise<AiPost | null> {
  const r = aiJson<AiPost>(
    await aiChat(
      [
        {
          role: 'user',
          content: `Eres editor de Pichea, el directorio de Puerto Rico. Con la información de abajo escribe una nota corta para la sección de noticias de Pichea.
Reglas:
- Escribe con tus propias palabras en español de Puerto Rico. No copies oraciones de la fuente ni pongas citas textuales largas.
- No inventes datos: usa solo lo que dice la fuente. Si algo no está claro, no lo afirmes.
- "relevante" es false si la noticia no es de Puerto Rico, es un crimen o tragedia con víctimas, es política partidista, o no le sirve a la gente que busca negocios, lugares, eventos o información útil de la isla.
Responde SOLO JSON: {"relevante": true|false, "titulo": "máximo 90 letras, distinto al de la fuente", "resumen": "2 oraciones", "explicacion": "2 o 3 párrafos cortos (máximo 170 palabras) que expliquen qué pasó y qué significa para la gente o los negocios de Puerto Rico", "tema": uno de [${Object.keys(TOPICS).join(', ')}]}

Fuente: ${it.source}
Título original: ${it.title}
Descripción: ${it.description}
Texto: ${text.slice(0, 4000)}`,
        },
      ],
      { maxTokens: 900, temperature: 0.3 },
    ),
  );
  if (!r || r.relevante === false || !r.titulo || !r.resumen) return null;
  return r;
}

export type BotReport = { feeds: { url: string; items: number; error?: string }[]; created: number; skipped: number; aiFailed: number };

/** Corre el bot de noticias: busca, escribe y guarda como pendiente para que el admin apruebe. */
export async function runNewsBot(opts: { max?: number; feeds?: string[] } = {}): Promise<BotReport> {
  const c = createAdminClient();
  const report: BotReport = { feeds: [], created: 0, skipped: 0, aiFailed: 0 };
  if (!c) return report;
  const { data: st } = await c.from('settings').select('value').eq('key', 'news_feeds').maybeSingle();
  const feeds = opts.feeds || (st?.value ? String(st.value).split(/\s+/).filter((u) => /^https?:\/\//.test(u)) : DEFAULT_FEEDS);
  const all: Item[] = [];
  for (const f of feeds.slice(0, 15)) {
    const r = await readFeed(f);
    report.feeds.push({ url: f, items: r.items.length, error: r.error });
    all.push(...r.items.slice(0, 6));
  }
  // Mezcla medios (uno de cada uno por turno) y quita los que ya están guardados.
  const bySource = new Map<string, Item[]>();
  for (const it of all) bySource.set(it.source, [...(bySource.get(it.source) || []), it]);
  const mixed: Item[] = [];
  for (let i = 0; i < 6; i++) for (const list of bySource.values()) if (list[i]) mixed.push(list[i]);
  const links = mixed.map((i) => i.link);
  const { data: seen } = links.length ? await c.from('posts').select('source_url').in('source_url', links) : { data: [] };
  const seenSet = new Set(((seen as { source_url: string }[]) || []).map((x) => x.source_url));
  const max = opts.max ?? 6;
  for (const it of mixed) {
    if (report.created >= max) break;
    if (seenSet.has(it.link)) {
      report.skipped++;
      continue;
    }
    const w = await writePost(it, await articleText(it.link));
    if (!w) {
      report.aiFailed++;
      continue;
    }
    const { error } = await c.from('posts').insert({
      slug: slugify(w.titulo!),
      kind: 'noticia',
      title: w.titulo!.slice(0, 160),
      summary: w.resumen!.slice(0, 600),
      body: (w.explicacion || '').slice(0, 3000),
      topic: TOPICS[w.tema || ''] ? w.tema : null,
      source_name: it.source.slice(0, 80),
      source_url: it.link,
      status: 'pending',
      author: 'Pichea AI',
    });
    if (!error) report.created++;
    seenSet.add(it.link);
  }
  return report;
}

export async function getNewsSitemapEntries(): Promise<Array<{slug: string; published_at: string}>> {
  const client = createAdminClient();
  if (!client) return [];
  const { data, error } = await client.from('posts').select('slug,published_at')
    .eq('status', 'approved').eq('kind', 'noticia').not('published_at', 'is', null)
    .order('published_at', { ascending: false }).limit(1000);
  if (error) throw error;
  return (data ?? []).filter((row): row is {slug:string;published_at:string} =>
    typeof row.slug === 'string' && !!row.slug && typeof row.published_at === 'string');
}
