import Link from 'next/link';
import TopBar from '@/components/TopBar';
import { Sec } from '@/components/Dash';
import Off from '@/components/Off';
import HomeWeekend from '@/components/HomeWeekend';
import { events as editorialEvents } from '@/app/cartelera/events';
import { homeWeekend } from '@/lib/home-weekend';
import TvSlider from '@/components/TvSlider';
import NewsCard from '@/components/NewsCard';
import { ListingCard } from '@/components/ListingCard';
import { getListings, hasPhoto } from '@/lib/db';
import { getTvVideos } from '@/lib/tv';
import { getPosts } from '@/lib/news';
import { createAdminClient } from '@/lib/supabase/server';
import { featureOn } from '@/lib/auth';

export const revalidate = 300;
export const metadata = { title: 'Qué hacer este fin de semana — Pichea', description: 'Eventos, lugares, entrevistas de Pichea TV y noticias para tu fin de semana en Puerto Rico.' };

type Ev = { id: string; title: string; starts_at: string; venue: string | null; town: string | null; price: number; photo_url: string | null };

export default async function FinDeSemana() {
  if(!(await featureOn('feature_events'))) return <Off name="Eventos"/>;
  const w = homeWeekend();
  const c = createAdminClient();
  const [evs, tv, news, listings] = await Promise.all([
    c ? c.from('events').select('id,title,starts_at,venue,town,price,photo_url').eq('status', 'approved').gte('starts_at', w.start).lt('starts_at', w.end).order('starts_at').limit(30) : Promise.resolve({ data: [] }),
    getTvVideos({ onlyFeatured: true }),
    getPosts({ status: 'approved', limit: 8 }),
    getListings({ mergeDuplicates: true }),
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
      <HomeWeekend events={events} editorial={editorialEvents} full />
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
              <ListingCard key={l.id} l={l} imageAlt={l.name} />
            ))}
          </div>
        </Sec>
      ))}
    </>
  );
}
