import { CardPromo } from '@/components/NextStep';
import { T,Tx } from '@/components/I18n';
import HomeWeather from '@/components/HomeWeather';
import HomeEvents from '@/components/HomeEvents';
import Link from 'next/link';
import { publicUrl } from '@/lib/public-sections';
import { pageMeta } from '@/lib/seo';
import JsonLd from '@/components/JsonLd';
import PublicSectionLinks from '@/components/PublicSectionLinks';
import HomeShortcuts from '@/components/HomeShortcuts';
import NearYou from '@/components/NearYou';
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
import NewsSlider from '@/components/NewsSlider';
import { getPosts } from '@/lib/news';
import HomeToday from '@/components/HomeToday';
import HomeNearbyOffers from '@/components/HomeNearbyOffers';
import HomeWeekend from '@/components/HomeWeekend';
import { homeOfferCards } from '@/lib/home-offer-cards';
import { prDay, type HomePlan } from '@/lib/home-today';
import { liveDeals } from '@/lib/deals';
import { events as editorialEvents } from '@/app/cartelera/events';
import { homeTodayWindow,pickEditorialEventsInWindow } from '@/lib/home-weekend';
import PushPrompt from '@/components/PushPrompt';

export const revalidate = 60;
export const metadata = pageMeta({
  title: 'Pichea: negocios, restaurantes y eventos en Puerto Rico',
  description: 'Descubre dónde comer, qué hacer y qué negocios hay cerca de ti en Puerto Rico. Explora alquileres, servicios, ofertas y eventos con Pichea.',
  path: '/',
  image: '/og-default.png',
  imageAlt: 'Pichea, directorio de Puerto Rico',
});

const ROWS = [
  { title: 'Dónde comer', cats: ['restaurantes'] },
  { title: 'Playas', cats: ['playas'] },
  { title: 'Atracciones y aventura', cats: ['atracciones'] },
  { title: 'Botes y tours', cats: ['botes'] },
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
  // Premium: hasta 3 negocios con foto en el banner del inicio, en orden distinto cada hora.
  const hourSeed = Math.floor(Date.now() / 36e5);
  const premiumHero = listings
    .filter((l) => l.plan === 'premium' && l.photo_url)
    .sort((a, b) => ((a.id.length * 31 + hourSeed) % 7) - ((b.id.length * 31 + hourSeed) % 7))
    .slice(0, 3)
    .map((l) => ({ id: l.id, kicker: l.name.toUpperCase(), title: l.about ? l.about.slice(0, 70) : `${l.type} en ${l.town}`, cta: 'Ver negocio', href: `/negocio/${encodeURIComponent(l.id)}`, img: l.photo_url as string }));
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
  const now = new Date();
  const day = prDay(now);
  const eventsEnabled = st.feature_events !== 'off';
  const todayEvents = eventsEnabled ? events.filter(e => prDay(new Date(e.starts_at)) === day && Date.parse(e.starts_at)>=now.getTime()) : [];
  const externalToday = eventsEnabled ? pickEditorialEventsInWindow(editorialEvents,homeTodayWindow(now)) : [];
  plans.unshift(...todayEvents.map(e => ({ id:e.id, name:e.title, town:e.town || '', kind:'out' as const, href:`/eventos/${encodeURIComponent(e.id)}`, day })));
  plans.unshift(...externalToday.map(e=>({id:'editorial-'+e.slug,name:e.title,town:e.town,kind:'out' as const,href:'/cartelera/'+encodeURIComponent(e.slug),day,note:'Consulta horarios'})));
  plans.push(...todayEvents.filter(e => e.price === 0).map(e => ({ id:e.id, name:e.title, town:e.town || '', kind:'free' as const, href:`/eventos/${encodeURIComponent(e.id)}`, day })));
  const renderListingRow = (r: typeof ROWS[number]) => {
    const items = listings.filter(l => r.cats.includes(l.category)).slice(0, 12);
    if (!items.length) return null;
    return (
      <section className="section" key={r.title}>
        <div className="section-title">
          <h2><Tx text={r.title}/></h2>
          <Link href={`/explorar/${r.cats[0]}`}><Tx text="Ver todos"/></Link>
        </div>
        <div className="hscroll">
          {items.map(l => <ListingCard key={l.id} l={l} />)}
        </div>
      </section>
    );
  };

  return (
    <>
      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: 'Pichea',
            url: publicUrl('/'),
            logo: publicUrl('/icon-512.png'),
            email: 'picheapp@gmail.com',
          },
          {
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: 'Pichea',
            url: publicUrl('/'),
            inLanguage: 'es-PR',
            potentialAction: {
              '@type': 'SearchAction',
              target: `${publicUrl('/buscar')}?q={search_term_string}`,
              'query-input': 'required name=search_term_string',
            },
          },
        ]}
      />
      <header className="home-top">
        <h1 className="home-lead">Pichea: negocios, restaurantes y eventos en Puerto Rico</h1>
        <HomeSearch placeholder={st.home_search} />
        <div className="home-banner">
          <HeroSlider
            ads={heroAds.filter((a) => a.image_url || a.photo).map((a) => ({ id: a.id, kicker: a.name.toUpperCase(), title: a.headline, cta: CTA_LABEL[a.cta] || 'Ver más', href: adHref(a), img: (a.image_url || a.photo) as string }))}
            premium={premiumHero}
          />
        </div>
        <nav className="hq-row" aria-label="Accesos rápidos">
          <Link href="/asistente" className="ai-pill">
            ✨ <T es="Pregúntale a Pichea AI" en="Ask Pichea AI"/>
          </Link>
          <Link href="/mapa?cerca=1" className="hq-pill">📍 <T es="Cerca de mí" en="Near me"/></Link>
          <Link href="/radar" className="hq-pill">Pichea Radar</Link><Link href="/trip" className="hq-pill">Pichea Trip</Link><Link href="/perfil/alertas" className="hq-pill"><T es="Alertas" en="Alerts"/></Link>
          <Link href="/ofertas" className="hq-pill">🏷️ <T es="Ofertas de hoy" en="Today’s offers"/></Link>
          <Link href="/fin-de-semana" className="hq-pill">🎉 <Tx text="Este fin de semana"/></Link>
          <Link href="/tv" className="hq-pill">▶ Pichea TV</Link>
          <Link href="/buscar?r=1" className="hq-pill">📅 <T es="Reservar" en="Book"/></Link>
        </nav>
      </header>

      <section className="section home-cats">
        <div className="hscroll">
          {main.map((c) => (
            <CategoryChip key={c.slug} c={c} />
          ))}
        </div>
      </section>

      <PushPrompt />

      {stories.length > 0 && (
        <section className="section">
          <Stories items={stories} showNames />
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

      <HomeShortcuts eventsEnabled={eventsEnabled} />

      {renderListingRow(ROWS[0]) ?? (
        <section className="section">
          <div className="section-title"><h2><Tx text="Dónde comer"/></h2><Link href="/explorar/restaurantes"><Tx text="Ver todos"/></Link></div>
        </section>
      )}
      {news.posts.length > 0 && (
        <section className="section home-news">
          <NewsSlider>
            {news.posts.map((p) => (
              <NewsCard key={p.id} p={p} />
            ))}
          </NewsSlider>
        </section>
      )}
      {st.feature_events !== 'off' && <HomeEvents events={events} />}

      <section className="section home-tv">
        {tv.videos.length > 0 ? (
          <TvSlider items={tv.videos.map((v) => ({ id: v.id, youtube_id: v.youtube_id, title: v.title, listing: v.listing ? { id: v.listing.id, name: v.listing.name } : null }))} title="Pichea TV · Entrevistas" />
        ) : (
          <div className="section-title"><h2>Pichea TV</h2><Link href="/tv">Ver Pichea TV</Link></div>
        )}
      </section>

      {listings.some(l => ROWS[1].cats.includes(l.category)) && (
        <section className="section">
          <Link href="/publicar" className="addbar">
            <span>
              <b><Tx text="¿Tienes un negocio?"/></b>
              <small><T es="Publícalo gratis: negocio, servicio, propiedad y más" en="List your business, service, property and more for free"/></small>
            </span>
            <span className="addbtn"><Tx text="Publicar gratis"/></span>
          </Link>
        </section>
      )}
      {ROWS.slice(1).map(renderListingRow)}

      {eventsEnabled && <HomeWeekend events={events} editorial={editorialEvents}/>}
      <HomeToday plans={plans} day={day} />
      <HomeNearbyOffers offers={homeOfferCards(deals.deals)} />

      <PublicSectionLinks eventsEnabled={eventsEnabled} /><div className="section"><CardPromo /></div>

      <section className="section" style={{ paddingBottom: 24 }}>
        <div className="panel">
          <h3><Tx text="Maneja tu negocio en Pichea"/></h3>
          <p><T es="Facturas, ventas, reservas, tienda, historias y reseñas en un solo panel." en="Invoices, sales, bookings, shop, stories and reviews in one dashboard."/></p>
          <Link href="/negocios" className="cta" style={{ height: 48, fontSize: 15 }}>
            Entrar como negocio
          </Link>
        </div>
      </section>
    </>
  );
}
