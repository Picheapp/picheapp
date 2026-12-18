import HomeWeather from '@/components/HomeWeather';
import Link from 'next/link';
import CatIcon from '@/components/CatIcon';
import NearYou from '@/components/NearYou';
import ThemeToggle from '@/components/ThemeToggle';
import Icon from '@/components/Icon';
import CategoryChip from '@/components/CategoryChip';
import HeroSlider from '@/components/HeroSlider';
import HomeSearch from '@/components/HomeSearch';
import { ListingCard, ListingRow } from '@/components/ListingCard';
import { categories } from '@/lib/data';
import { getListings, hasPhoto } from '@/lib/db';
import { getSettings } from '@/lib/auth';
import AdBanners from '@/components/AdBanners';
import { activeAds, adHref } from '@/lib/ads';
import { CTA_LABEL } from '@/lib/adFormats';
import Stories, { type StoryItem } from '@/components/Stories';
import { createAdminClient } from '@/lib/supabase/server';
import TvSlider from '@/components/TvSlider';
import { getTvVideos } from '@/lib/tv';
import NewsCard from '@/components/NewsCard';
import { getPosts } from '@/lib/news';
import HomeToday from '@/components/HomeToday';
import HomeNearbyOffers from '@/components/HomeNearbyOffers';
import HomeWeekend from '@/components/HomeWeekend';
import { homeOfferCards } from '@/lib/home-offer-cards';
import { prDay, type HomePlan } from '@/lib/home-today';
import { liveDeals } from '@/lib/deals';

export const revalidate = 60;

const ROWS = [
  { title: 'Dónde comer', cats: ['restaurantes'] },
  { title: 'Playas', cats: ['playas'] },
  { title: 'Atracciones y aventura', cats: ['atracciones'] },
  { title: 'Botes y tours', cats: ['botes'] },
  { title: 'Eventos y conciertos', cats: ['eventos'] },
  { title: 'Salir de noche', cats: ['vida-nocturna'] },
  { title: 'Museos', cats: ['museos'] },
  { title: 'Compras', cats: ['compras'] },
  { title: 'Para la familia', cats: ['familia'] },
  { title: 'Supermercados y farmacias', cats: ['supermercados', 'farmacias'] },
];


export default async function Home() {
  const [all, ads, heroAds, st, tv, news, deals] = await Promise.all([getListings(), activeAds('home'), activeAds('hero', undefined, 2), getSettings(), getTvVideos({ onlyFeatured: true }), getPosts({ status: 'approved', limit: 6 }), liveDeals({ limit: 36 })]);
  // En el inicio solo salen negocios con foto propia, y una sola vez cada uno aunque esté repetido en el directorio.
  const keyOf = (l: { name: string; town?: string | null }) => `${l.name}|${l.town || ''}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\(.*?\)|[^a-z0-9|]/g, '');
  const seenKey = new Set<string>();
  const listings = all.filter(hasPhoto).filter((l) => (seenKey.has(keyOf(l)) ? false : (seenKey.add(keyOf(l)), true)));
  type HomeEv = { id: string; title: string; starts_at: string; venue: string | null; town: string | null; price: number; photo_url: string | null };
  let events: HomeEv[] = [];
  let stories: StoryItem[] = [];
  const adb = createAdminClient();
  if (adb) {
    const { data: evs } = await adb
      .from('events')
      .select('id,title,starts_at,venue,town,price,photo_url')
      .eq('status', 'approved')
      .gte('starts_at', new Date().toISOString())
      .lte('starts_at', new Date(Date.now() + 8 * 864e5).toISOString())
      .order('starts_at')
      .limit(48);
    events = (evs as HomeEv[]) || [];
    const { data } = await adb.from('stories').select('id,url,kind,caption,listing_id,listings(name,photo_url)').gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(30);
    const seen = new Set<string>();
    stories = ((data as unknown as (StoryItem & { listings: { name: string; photo_url: string | null } | null })[]) || [])
      .map((x) => ({ id: x.id, url: x.url, kind: x.kind, caption: x.caption, listing_id: x.listing_id, name: x.listings?.name, logo: x.listings?.photo_url }))
      .filter((x) => (seen.has(x.listing_id) ? false : (seen.add(x.listing_id), true)));
  }
  const main = categories.filter((c) => c.section === 'principal');
  const promoted = listings.filter((l) => l.plan && l.plan !== 'free');
  const seenPick = new Set(promoted.map((l) => l.id));
  const picks = [...promoted, ...listings.filter((l) => l.featured && !seenPick.has(l.id))].slice(0, 12);

  const plans: HomePlan[] = [];
  const proposed = new Set<string>();
  for (const l of listings) {
    const kind = l.category === 'restaurantes' ? 'eat' : l.category === 'vida-nocturna' ? 'out' : null;
    const slot = `${kind}|${l.town}`;
    if (!kind || proposed.has(slot)) continue;
    proposed.add(slot);
    plans.push({ id:l.id, name:l.name, town:l.town, kind, href:`/negocio/${encodeURIComponent(l.id)}` });
  }
  const day = prDay(new Date());
  const todayEvents = events.filter(e => prDay(new Date(e.starts_at)) === day);
  plans.unshift(...todayEvents.map(e => ({ id:e.id, name:e.title, town:e.town || '', kind:'out' as const, href:`/eventos/${encodeURIComponent(e.id)}`, day })));
  plans.push(...todayEvents.filter(e => e.price === 0).map(e => ({ id:e.id, name:e.title, town:e.town || '', kind:'free' as const, href:`/eventos/${encodeURIComponent(e.id)}`, day })));
  const renderListingRow = (r: typeof ROWS[number]) => {
    const items = listings.filter(l => r.cats.includes(l.category)).slice(0, 12);
    if (!items.length) return null;
    return (
      <section className="section" key={r.title}>
        <div className="section-title">
          <h2>{r.title}</h2>
          <Link href={`/explorar/${r.cats[0]}`}>Ver todos</Link>
        </div>
        <div className="hscroll">
          {items.map(l => <ListingCard key={l.id} l={l} />)}
        </div>
      </section>
    );
  };

  return (
    <>
      <header className="home-top">
        <div className="row between home-brand">
          <div className="logo">
            <img src="/logo-192.png" alt="Pichea" width={38} height={38} style={{ borderRadius: 11, background: "#000", objectFit: "cover" }} />
            <span className="logo-word">PICHEA</span>
          </div>
          <div className="row gap-8">
            <ThemeToggle className="round-btn" />
            <Link href="/mensajes" className="round-btn" aria-label="Mensajes">
              <Icon name="chat" size={20} />
            </Link>
            <Link href="/perfil?tab=notificaciones" className="round-btn" aria-label="Notificaciones">
              <Icon name="bell" size={20} />
            </Link>
          </div>
        </div>
        <HomeSearch placeholder={st.home_search} />
        <div className="home-banner">
          <HeroSlider ads={heroAds.filter((a) => a.image_url || a.photo).map((a) => ({ id: a.id, kicker: a.name.toUpperCase(), title: a.headline, cta: CTA_LABEL[a.cta] || 'Ver más', href: adHref(a), img: (a.image_url || a.photo) as string }))} />
        </div>
        <nav className="hq-row" aria-label="Accesos rápidos">
          <Link href="/asistente" className="ai-pill">
            ✨ Pregúntale a Pichea AI
          </Link>
          <Link href="/mapa?cerca=1" className="hq-pill">📍 Cerca de mí</Link>
          <Link href="/ofertas" className="hq-pill">🏷️ Ofertas de hoy</Link>
          <Link href="/fin-de-semana" className="hq-pill">🎉 Este fin de semana</Link>
          <Link href="/tv" className="hq-pill">▶ Pichea TV</Link>
          <Link href="/buscar?r=1" className="hq-pill">📅 Reservar</Link>
        </nav>
      </header>

      <section className="section home-cats">
        <div className="hscroll">
          {main.map((c) => (
            <CategoryChip key={c.slug} c={c} />
          ))}
        </div>
      </section>

      {stories.length > 0 && (
        <section className="section">
          <Stories items={stories} showNames />
        </section>
      )}

      {events.length > 0 && (
        <section className="section">
          <div className="section-title">
            <h2>Esta semana</h2>
            <Link href="/eventos">Ver todos</Link>
          </div>
          <div className="hscroll">
            {events.map((e) => (
              <Link key={e.id} href={`/eventos/${e.id}`} className="ev-card">
                <div className="ev-ph" style={{ backgroundImage: e.photo_url ? `url(${e.photo_url})` : undefined }}>
                  <span className="ev-date">
                    <b>{new Date(e.starts_at).toLocaleDateString('es-PR', { day: 'numeric', timeZone: 'America/Puerto_Rico' })}</b>
                    {new Date(e.starts_at).toLocaleDateString('es-PR', { month: 'short', timeZone: 'America/Puerto_Rico' })}
                  </span>
                </div>
                <div className="ev-body">
                  <b>{e.title}</b>
                  <span>
                    {e.town || e.venue} · {Number(e.price) > 0 ? `Desde $${Number(e.price)}` : 'Gratis'}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {ads.length > 0 && (
        <section className="section">
          <AdBanners ads={ads} />
        </section>
      )}

      <section className="section">
        <NearYou picks={picks} />
      </section>

      <HomeWeather />

      <section className="section">
        <div className="hub">
          <Link href="/mapa">
            <i style={{ background: '#FFF4D6', color: '#8A5A00' }}>
              <Icon name="pin" size={22} />
            </i>
            <b>Mapa</b>
            <span>Negocios cerca de ti</span>
          </Link>
          <Link href="/tareas">
            <i style={{ background: '#E4F2E7', color: '#1E6B3E' }}>
              <CatIcon name="wrench" size={22} />
            </i>
            <b>Servicios</b>
            <span>Pide cotizaciones gratis</span>
          </Link>
          <Link href="/eventos">
            <i style={{ background: '#F1E8FD', color: '#6B21A8' }}>
              <CatIcon name="ticket" size={22} />
            </i>
            <b>Eventos</b>
            <span>Boletos con QR</span>
          </Link>
          <Link href="/clasificados">
            <i style={{ background: '#E0F4FA', color: '#0F6E8C' }}>
              <CatIcon name="percent" size={22} />
            </i>
            <b>Clasificados</b>
            <span>Compra y vende</span>
          </Link>
        </div>
      </section>

      {ROWS.slice(0, 2).map(renderListingRow)}
      <HomeToday plans={plans} day={day} />
      <HomeNearbyOffers offers={homeOfferCards(deals.deals)} />
      <HomeWeekend events={events} />

      {tv.videos.length > 0 && (
        <section className="section home-tv">
          <TvSlider items={tv.videos.map((v) => ({ id: v.id, youtube_id: v.youtube_id, title: v.title, listing: v.listing ? { id: v.listing.id, name: v.listing.name } : null }))} title="Pichea TV · Entrevistas" />
        </section>
      )}
      {listings.some(l => ROWS[1].cats.includes(l.category)) && (
        <section className="section">
          <Link href="/publicar" className="addbar">
            <span>
              <b>¿Tienes un negocio?</b>
              <small>Publícalo gratis: negocio, servicio, propiedad y más</small>
            </span>
            <span className="addbtn">Publicar gratis</span>
          </Link>
        </section>
      )}
      {ROWS.slice(2).map(renderListingRow)}

      {news.posts.length > 0 && (
        <section className="section">
          <div className="section-title">
            <h2>Noticias de Puerto Rico</h2>
            <Link href="/noticias">Ver todas</Link>
          </div>
          <div className="hscroll">
            {news.posts.map((p) => (
              <NewsCard key={p.id} p={p} />
            ))}
          </div>
        </section>
      )}

      <section className="section" style={{ paddingBottom: 24 }}>
        <div className="panel">
          <h3>Maneja tu negocio en Pichea</h3>
          <p>Facturas, ventas, reservas, tienda, historias y reseñas en un solo panel.</p>
          <Link href="/negocios" className="cta" style={{ height: 48, fontSize: 15 }}>
            Entrar como negocio
          </Link>
        </div>
      </section>
    </>
  );
}
