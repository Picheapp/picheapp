import { T,Tx } from '@/components/I18n';
import HomeEvents from '@/components/HomeEvents';
import Link from 'next/link';
import { publicUrl } from '@/lib/public-sections';
import PublicSectionLinks from '@/components/PublicSectionLinks';
import NearYou from '@/components/NearYou';
import HomeSearch from '@/components/HomeSearch';
import { ListingCard } from '@/components/ListingCard';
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
import HomeHero, { type HeroSlide } from '@/components/HomeHero';
import HomeAside from '@/components/HomeAside';
import HomeTabs from '@/components/HomeTabs';
import { heroPhotos, homeCategories, homePhotoCredits } from '@/lib/home-photos';
import { individualConnectOffer } from '@/lib/connect-public-pricing';
import { CLASSIFIED_CATS, ccat } from '@/lib/market';
import '@/components/home-portal.css';

export const revalidate = 60;
export const metadata = {
  title: 'Pichea: negocios, restaurantes y eventos en Puerto Rico',
  description: 'Descubre dónde comer, qué hacer y qué negocios hay cerca de ti en Puerto Rico. Explora alquileres, servicios, ofertas y eventos con Pichea.',
  alternates: { canonical: publicUrl('/') },
};

const SERVICE_CATS = categories.filter((c) => c.section === 'servicios').map((c) => c.slug);
const ROWS = [
  { title: 'Restaurantes', cats: ['restaurantes'] },
  { title: 'Servicios', cats: SERVICE_CATS, href: '/explorar' },
  { title: 'Belleza', cats: ['belleza', 'barberias'] },
  { title: 'Playas', cats: ['playas'] },
  { title: 'Atracciones y aventura', cats: ['atracciones'] },
  { title: 'Botes y tours', cats: ['botes'] },
  { title: 'Salir de noche', cats: ['vida-nocturna'] },
  { title: 'Museos', cats: ['museos'] },
  { title: 'Compras', cats: ['compras'] },
  { title: 'Para la familia', cats: ['familia'] },
  { title: 'Supermercados y farmacias', cats: ['supermercados', 'farmacias'] },
] as { title: string; cats: string[]; href?: string }[];

const AI_PROMPTS = [
  ['¿Dónde como mofongo cerca de Bayamón?', 'Where can I eat mofongo near Bayamón?'],
  ['¿Qué hago este fin de semana con los nenes?', 'What can I do this weekend with the kids?'],
  ['Necesito un plomero', 'I need a plumber'],
] as const;
const usd = (n: number) => '$' + n.toLocaleString('en-US');


export default async function Home() {
  const [all, ads, heroAds, st, tv, news, deals] = await Promise.all([getListings(), activeAds('home'), activeAds('hero', undefined, 2), getSettings(), getTvVideos({ onlyFeatured: true }), getPosts({ status: 'approved', limit: 6 }), liveDeals({ limit: 36 })]);
  // En el inicio solo salen negocios con foto propia, y una sola vez cada uno aunque esté repetido en el directorio.
  const keyOf = (l: { name: string; town?: string | null }) => `${l.name}|${l.town || ''}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\(.*?\)|[^a-z0-9|]/g, '');
  const seenKey = new Set<string>();
  const listings = all.filter(hasPhoto).filter((l) => (seenKey.has(keyOf(l)) ? false : (seenKey.add(keyOf(l)), true)));
  type HomeEv = { id: string; title: string; starts_at: string; venue: string | null; town: string | null; price: number; photo_url: string | null };
  let events: HomeEv[] = [];
  let stories: StoryItem[] = [];
  type Classified = { id: string; title: string; price: number | null; town: string | null; category: string; photo_url: string | null };
  let classifieds: Classified[] = [];
  const adb = createAdminClient();
  if (adb) {
    const [{ data: evs }, { data }, { data: cls }] = await Promise.all([adb
      .from('events')
      .select('id,title,starts_at,venue,town,price,photo_url')
      .eq('status', 'approved')
      .gte('starts_at', new Date().toISOString())
      .order('starts_at')
      .limit(48),
    adb.from('stories').select('id,url,kind,caption,listing_id,listings(name,photo_url)').gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(30),
    adb.from('classifieds').select('id,title,price,town,category,photo_url').eq('status', 'approved').not('photo_url', 'is', null).order('boosted', { ascending: false }).order('created_at', { ascending: false }).limit(6)]);
    events = (evs as HomeEv[]) || [];
    classifieds = ((cls as Classified[]) || []).filter((c) => c.photo_url);
    const seen = new Set<string>();
    stories = ((data as unknown as (StoryItem & { listings: { name: string; photo_url: string | null } | null })[]) || [])
      .map((x) => ({ id: x.id, url: x.url, kind: x.kind, caption: x.caption, listing_id: x.listing_id, name: x.listings?.name, logo: x.listings?.photo_url }))
      .filter((x) => (seen.has(x.listing_id) ? false : (seen.add(x.listing_id), true)));
  }
  const promoted = listings.filter((l) => l.plan && l.plan !== 'free');
  // Premium: hasta 3 negocios con foto en el banner del inicio, en orden distinto cada hora.
  const hourSeed = Math.floor(Date.now() / 36e5);
  const premiumHero = listings
    .filter((l) => l.plan === 'premium' && l.photo_url)
    .sort((a, b) => ((a.id.length * 31 + hourSeed) % 7) - ((b.id.length * 31 + hourSeed) % 7))
    .slice(0, 3)
    .map((l): HeroSlide => ({ key: l.id, sponsor: l.name, es: l.about ? l.about.slice(0, 70) : `${l.type} en ${l.town}`, ctaEs: 'Ver negocio', ctaEn: 'View business', href: `/negocio/${encodeURIComponent(l.id)}`, img: l.photo_url as string }));
  const paidHero = heroAds.filter((a) => a.image_url || a.photo)
    .map((a): HeroSlide => ({ key: a.id, adId: a.id, sponsor: a.name, es: a.headline, ctaEs: CTA_LABEL[a.cta] || 'Ver más', href: adHref(a), img: (a.image_url || a.photo) as string }));
  const slides: HeroSlide[] = [
    { key: 'san-juan', img: heroPhotos.sanJuan.src, es: 'Viejo San Juan', ctaEs: 'Ver atracciones', ctaEn: 'See attractions', href: '/explorar/atracciones' },
    ...paidHero,
    ...premiumHero,
    { key: 'playas', img: heroPhotos.playa.src, es: 'Playa Flamenco, Culebra', ctaEs: 'Ver playas', ctaEn: 'See beaches', href: '/explorar/playas' },
    { key: 'comer', img: heroPhotos.comida.src, es: 'Mofongo, lechón y más', en: 'Mofongo, lechón and more', ctaEs: 'Ver restaurantes', ctaEn: 'See restaurants', href: '/explorar/restaurantes' },
    { key: 'aventura', img: heroPhotos.cueva.src, es: 'Cueva Ventana, Arecibo', ctaEs: 'Ver atracciones', ctaEn: 'See attractions', href: '/explorar/atracciones' },
  ];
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
  const rowItems = (r: typeof ROWS[number]) => listings.filter((l) => r.cats.includes(l.category)).slice(0, 10);
  const tabs = ROWS.filter((r) => rowItems(r).length > 0);
  const renderListingRow = (r: typeof ROWS[number]) => (
    <div key={r.title}>
      <div className="hscroll">{rowItems(r).map((l) => <ListingCard key={l.id} l={l} />)}</div>
      <Link className="hp-more" href={r.href || `/explorar/${r.cats[0]}`}><Tx text="Ver todos" />: <Tx text={r.title} /></Link>
    </div>
  );

  return (
    <div className="hp">
      <HomeHero slides={slides}>
        <div className="hp-hero-copy">
          <h1><T es="Puerto Rico, a tu alcance." en="Puerto Rico, within reach." /></h1>
          <p><T es="Descubre lugares, experiencias y negocios." en="Discover places, experiences and businesses." /></p>
        </div>
        <div className="hp-search"><HomeSearch placeholder={st.home_search} /></div>
        <nav className="hq-row" aria-label="Accesos rápidos">
          <Link href="/asistente" className="ai-pill">✨ <T es="Pregúntale a Pichea AI" en="Ask Pichea AI" /></Link>
          <Link href="/mapa?cerca=1" className="hq-pill">📍 <T es="Cerca de mí" en="Near me" /></Link>
        </nav>
      </HomeHero>

      <nav className="hp-quick" aria-label="Pichea AI y herramientas">
        <b>Pichea AI</b>
        {AI_PROMPTS.map(([es, en]) => <Link key={es} href={`/asistente?q=${encodeURIComponent(es)}`} className="hp-prompt" prefetch={false}><T es={es} en={en} /></Link>)}
        <span className="hp-quick-tools">
          <Link href="/radar">Pichea Radar</Link>
          <Link href="/trip">Pichea Trip</Link>
          <Link href="/buscar?r=1"><T es="Reservar" en="Book" /></Link>
          <Link href="/perfil/alertas"><T es="Alertas" en="Alerts" /></Link>
          <Link href="/ofertas" className="hp-phone"><T es="Ofertas" en="Offers" /></Link>
          <Link href="/tv" className="hp-phone">Pichea TV</Link>
        </span>
      </nav>

      <div className="hp-layout">
        <div className="hp-main">
          <section className="section hp-cats" aria-labelledby="hp-cats-title">
            <div className="section-title">
              <h2 id="hp-cats-title"><T es="Categorías" en="Categories" /></h2>
              <Link href="/explorar"><T es="Ver todas las categorías" en="See all categories" /></Link>
            </div>
            <ul className="hp-cat-grid">
              {homeCategories.filter((c) => eventsEnabled || c.slug !== 'eventos').map((c) => (
                <li key={c.slug}><Link href={c.href}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={c.photo.src} alt="" loading="lazy" />
                  <span><Tx text={c.label} /></span>
                </Link></li>
              ))}
            </ul>
          </section>

          <PushPrompt />
          {stories.length > 0 && <section className="section"><Stories items={stories} showNames /></section>}
          {ads.length > 0 && <section className="section"><AdBanners ads={ads} /></section>}
          {eventsEnabled && <HomeEvents events={events} />}
          <section className="section"><NearYou picks={picks} /></section>
        </div>
        <HomeAside events={events} news={news.posts} eventsEnabled={eventsEnabled} />
      </div>

      <HomeNearbyOffers offers={homeOfferCards(deals.deals)} />

      <section className="section home-tv">
        {tv.videos.length > 0 ? (
          <TvSlider items={tv.videos.map((v) => ({ id: v.id, youtube_id: v.youtube_id, title: v.title, listing: v.listing ? { id: v.listing.id, name: v.listing.name } : null }))} title="Pichea TV · Entrevistas" />
        ) : (
          <div className="section-title"><h2>Pichea TV</h2><Link href="/tv"><T es="Ver Pichea TV" en="Watch Pichea TV" /></Link></div>
        )}
      </section>

      <HomeToday plans={plans} day={day} />
      {eventsEnabled && <HomeWeekend events={events} editorial={editorialEvents}/>}

      {tabs.length > 0 && (
        <section className="section hp-dir" aria-labelledby="hp-dir-title">
          <div className="section-title"><h2 id="hp-dir-title"><T es="Restaurantes y servicios" en="Restaurants & services" /></h2><Link href="/buscar"><T es="Ver el directorio" en="See the directory" /></Link></div>
          <HomeTabs tabs={tabs.map((r) => r.title)}>{tabs.map(renderListingRow)}</HomeTabs>
        </section>
      )}

      {st.feature_marketplace !== 'off' && (
        <section className="section hp-market" aria-labelledby="hp-market-title">
          <div className="section-title"><h2 id="hp-market-title">Marketplace</h2><Link href="/clasificados"><Tx text="Ver todos" /></Link></div>
          {classifieds.length > 0 && (
            <ul className="hp-market-grid">{classifieds.map((c) => (
              <li key={c.id}><Link href={`/clasificados/${encodeURIComponent(c.id)}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.photo_url as string} alt="" loading="lazy" />
                <b>{Number(c.price) > 0 ? usd(Number(c.price)) : ccat(c.category).label}</b>
                <span>{c.title}</span>
                {c.town && <small>{c.town}</small>}
              </Link></li>
            ))}</ul>
          )}
          <ul className="hp-market-cats">
            {CLASSIFIED_CATS.slice(0, 8).map((c) => <li key={c.slug}><Link href={`/clasificados?cat=${c.slug}`} prefetch={false}>{c.label}</Link></li>)}
            <li><Link href="/vender/nuevo" prefetch={false} className="hp-sell"><T es="Vender algo" en="Sell something" /></Link></li>
          </ul>
        </section>
      )}

      {news.posts.length > 0 && (
        <section className="section home-news">
          <NewsSlider>{news.posts.map((p) => <NewsCard key={p.id} p={p} />)}</NewsSlider>
        </section>
      )}

      <section className="section" aria-labelledby="hp-biz-title">
        <div className="hp-biz">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/tarjeta-digital/wallet.webp" alt="" width={188} height={232} loading="lazy" />
          <div className="hp-biz-copy">
            <h2 id="hp-biz-title"><T es="Haz crecer tu negocio con Pichea" en="Grow your business with Pichea" /></h2>
            <p><T es="Publica gratis y maneja facturas, ventas, reservas y reseñas en un solo panel. Con la Digital Card compartes tu WhatsApp, tus citas y tus redes con un solo QR." en="List for free and manage invoices, sales, bookings and reviews in one dashboard. With Digital Card you share your WhatsApp, bookings and social media with one QR." /></p>
            <div>
              <Link href="/publicar" className="hp-btn"><Tx text="Publicar gratis" /></Link>
              <Link href="/tarjeta-digital" className="hp-btn ghost"><T es={`Digital Card desde $${individualConnectOffer.monthlyCents / 100} al mes`} en={`Digital Card from $${individualConnectOffer.monthlyCents / 100} a month`} /></Link>
              <Link href="/negocios" className="hp-btn ghost"><T es="Soluciones para empresas" en="Business solutions" /></Link>
            </div>
          </div>
        </div>
      </section>

      <PublicSectionLinks eventsEnabled={eventsEnabled} />
      <details className="hp-credits">
        <summary><T es="Créditos de las fotos" en="Photo credits" /></summary>
        <ul>{homePhotoCredits.map((p) => <li key={p.credit}><a href={p.credit} target="_blank" rel="noopener noreferrer">{p.what}</a>: {p.author || 'Wikimedia Commons'}</li>)}</ul>
      </details>
    </div>
  );
}
