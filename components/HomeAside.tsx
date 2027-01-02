import Link from 'next/link';
import { sortUpcomingEvents } from '@/app/cartelera/editorial-list';
import { events as editorialEvents } from '@/app/cartelera/events';
import { individualConnectOffer } from '@/lib/connect-public-pricing';
import type { Post } from '@/lib/news';
import HomeWeather from './HomeWeather';
import { T, Tx } from './I18n';

type Ev = { id: string; title: string; starts_at: string; venue: string | null; town: string | null };
const day = new Intl.DateTimeFormat('es-PR', { day: 'numeric', timeZone: 'America/Puerto_Rico' });
const month = new Intl.DateTimeFormat('es-PR', { month: 'short', timeZone: 'America/Puerto_Rico' });
const price = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** Columna lateral del inicio. En el teléfono solo queda el tiempo; lo demás ya sale en el contenido. */
export default function HomeAside({ events, news, eventsEnabled }: { events: Ev[]; news: Post[]; eventsEnabled: boolean }) {
  const now = Date.now();
  const next = eventsEnabled ? sortUpcomingEvents(events.filter((e) => Date.parse(e.starts_at) >= now), editorialEvents, now)
    .filter((r) => r.date >= now).slice(0, 5)
    .map((r) => r.kind === 'native'
      ? { key: r.event.id, href: '/eventos/' + encodeURIComponent(r.event.id), title: r.event.title, place: r.event.town || r.event.venue, date: new Date(r.date) }
      : { key: r.event.slug, href: '/cartelera/' + encodeURIComponent(r.event.slug), title: r.event.title, place: r.event.town, date: new Date(r.date) }) : [];
  return (
    <aside className="hp-aside" aria-labelledby="hp-aside-title">
      <h2 id="hp-aside-title" className="hp-aside-title"><T es="Explora cerca de ti" en="Explore near you" /></h2>
      {eventsEnabled && (
        <section className="hp-box hp-box-events">
          <h3><Tx text="Eventos y conciertos" /></h3>
          {next.length > 0 && <ul>{next.map((e) => (
            <li key={e.key}><Link href={e.href}>
              <time dateTime={e.date.toISOString()}><b>{day.format(e.date)}</b>{month.format(e.date).replace('.', '')}</time>
              <span><b>{e.title}</b>{e.place && <small>{e.place}</small>}</span>
            </Link></li>
          ))}</ul>}
          <div className="hp-box-links">
            <Link href="/eventos"><T es="Próximos eventos" en="Upcoming events" /></Link>
            <Link href="/fin-de-semana"><Tx text="Este fin de semana" /></Link>
          </div>
        </section>
      )}
      <HomeWeather />
      <section className="hp-box hp-radar">
        <svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="96" /><circle cx="100" cy="100" r="64" /><circle cx="100" cy="100" r="32" /><path d="M100 100 168 32" /><circle className="dot" cx="142" cy="70" r="5" /><circle className="dot" cx="66" cy="58" r="4" /><circle className="dot" cx="74" cy="138" r="5" /></svg>
        <h3><Link href="/radar">Pichea Radar</Link></h3>
        <p><T es="Descubre qué está pasando cerca de ti." en="See what’s happening near you." /></p>
        <Link href="/mapa" className="hp-btn"><T es="Explorar mapa" en="Explore map" /></Link>
      </section>
      <section className="hp-box hp-card-promo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/tarjeta-digital/wallet.webp" alt="" width={94} height={116} loading="lazy" />
        <div>
          <h3>Digital Card</h3>
          <p><T es="Tu tarjeta de negocio digital." en="Your digital business card." /></p>
          <p className="hp-price"><T es={`Desde ${price.format(individualConnectOffer.monthlyCents / 100)} al mes`} en={`From ${price.format(individualConnectOffer.monthlyCents / 100)} a month`} /></p>
          <Link href="/tarjeta-digital"><T es="Ver la tarjeta" en="See the card" /></Link>
        </div>
      </section>
      {news.length > 0 && (
        <section className="hp-box hp-news">
          <h3><T es="Pichea Noticias" en="Pichea News" /></h3>
          <ul>{news.slice(0, 4).map((p) => <li key={p.id}><Link href={`/noticias/${p.slug}`}>{p.title}</Link></li>)}</ul>
          <div className="hp-box-links"><Link href="/noticias"><T es="Últimas noticias de Puerto Rico" en="Latest Puerto Rico news" /></Link></div>
        </section>
      )}
    </aside>
  );
}
