import Link from 'next/link';
import TopBar from '@/components/TopBar';
import { Empty, Sec } from '@/components/Dash';
import TvSlider from '@/components/TvSlider';
import NewsCard from '@/components/NewsCard';
import { ListingCard } from '@/components/ListingCard';
import { getListings, hasPhoto } from '@/lib/db';
import { getTvVideos } from '@/lib/tv';
import { getPosts } from '@/lib/news';
import { createAdminClient } from '@/lib/supabase/server';
import { ftime } from '@/lib/auth';

export const revalidate = 300;
export const metadata = { title: 'Qué hacer este fin de semana — Pichea', description: 'Eventos, lugares, entrevistas de Pichea TV y noticias para tu fin de semana en Puerto Rico.' };

/** Viernes a domingo de esta semana (o el que está pasando), en hora de Puerto Rico (UTC-4). */
function weekend() {
  const now = new Date(Date.now() - 4 * 3600e3); // reloj de PR expresado en UTC
  const dow = now.getUTCDay();
  const toFri = dow === 0 ? -2 : dow === 6 ? -1 : 5 - dow;
  const fri = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + toFri));
  const mon = new Date(fri.getTime() + 3 * 864e5);
  const toUtc = (d: Date) => new Date(d.getTime() + 4 * 3600e3).toISOString();
  const inWeekend = dow === 5 || dow === 6 || dow === 0;
  return { start: inWeekend ? new Date().toISOString() : toUtc(fri), end: toUtc(mon), label: fri.toLocaleDateString('es-PR', { day: 'numeric', month: 'long', timeZone: 'UTC' }) };
}

type Ev = { id: string; title: string; starts_at: string; venue: string | null; town: string | null; price: number; photo_url: string | null };

export default async function FinDeSemana() {
  const w = weekend();
  const c = createAdminClient();
  const [evs, tv, news, listings] = await Promise.all([
    c ? c.from('events').select('id,title,starts_at,venue,town,price,photo_url').eq('status', 'approved').gte('starts_at', w.start).lt('starts_at', w.end).order('starts_at').limit(30) : Promise.resolve({ data: [] }),
    getTvVideos({ onlyFeatured: true }),
    getPosts({ status: 'approved', limit: 8 }),
    getListings(),
  ]);
  const events = (evs.data as Ev[]) || [];
  const pick = (cats: string[]) => listings.filter((l) => hasPhoto(l) && cats.includes(l.category)).slice(0, 12);
  const rows = [
    { title: 'Para salir de noche', items: pick(['vida-nocturna']), href: '/explorar/vida-nocturna' },
    { title: 'Playas y aventura', items: pick(['playas', 'atracciones', 'botes']), href: '/explorar/playas' },
    { title: 'Para la familia', items: pick(['familia', 'museos']), href: '/explorar/familia' },
    { title: 'Dónde comer', items: pick(['restaurantes']), href: '/explorar/restaurantes' },
  ].filter((r) => r.items.length);
  const weekendNews = news.posts.filter((p) => ['eventos', 'turismo', 'gastronomia', 'clima'].includes(p.topic || '')).slice(0, 6);
  return (
    <>
      <TopBar title="Este fin de semana" back="/" />
      <Sec title={`Eventos desde el viernes ${w.label}`} right={<Link href="/eventos">Todos</Link>}>
        {events.length === 0 ? (
          <Empty cta={{ href: '/panel/evento', label: 'Publicar un evento' }}>Todavía no hay eventos para este fin de semana. ¿Organizas uno? Publícalo y vende boletos con QR.</Empty>
        ) : (
          <div className="hscroll">
            {events.map((e) => (
              <Link key={e.id} href={`/eventos/${e.id}`} className="ev-card">
                <div className="ev-ph" style={{ backgroundImage: e.photo_url ? `url(${e.photo_url})` : undefined }} />
                <div className="ev-body">
                  <b>{e.title}</b>
                  <span style={{ textTransform: 'capitalize' }}>
                    {ftime(e.starts_at)} · {e.town || e.venue} · {Number(e.price) > 0 ? `Desde $${Number(e.price)}` : 'Gratis'}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Sec>
      {tv.videos.length > 0 && (
        <Sec>
          <TvSlider items={tv.videos.map((v) => ({ id: v.id, youtube_id: v.youtube_id, title: v.title, listing: v.listing ? { id: v.listing.id, name: v.listing.name } : null }))} title="Mira en Pichea TV" />
        </Sec>
      )}
      {weekendNews.length > 0 && (
        <Sec title="Para tus planes" right={<Link href="/noticias">Noticias</Link>}>
          <div className="hscroll">
            {weekendNews.map((p) => (
              <NewsCard key={p.id} p={p} />
            ))}
          </div>
        </Sec>
      )}
      {rows.map((r, i) => (
        <Sec key={r.title} title={r.title} right={<Link href={r.href}>Ver todos</Link>} last={i === rows.length - 1}>
          <div className="hscroll">
            {r.items.map((l) => (
              <ListingCard key={l.id} l={l} />
            ))}
          </div>
        </Sec>
      ))}
    </>
  );
}
