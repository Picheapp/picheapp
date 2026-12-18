import { T,Tx } from './I18n';
import Link from 'next/link';
import { pickHomeWeekendEvents, type HomeWeekendEvent } from '@/lib/home-weekend';
import './home-discovery.css';

const date = new Intl.DateTimeFormat('es-PR',{weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'America/Puerto_Rico'});

export default function HomeWeekend({ events }: { events:HomeWeekendEvent[] }) {
  const upcoming=pickHomeWeekendEvents(events);
  return (
    <section className="section home-discovery" aria-labelledby="home-weekend-title">
      <div className="section-title">
        <h2 id="home-weekend-title"><Tx text="Este fin de semana"/></h2>
        <Link href="/fin-de-semana"><Tx text="Ver planes"/></Link>
      </div>
      <p className="home-discovery-context">Eventos en Puerto Rico · viernes a domingo.</p>
      {upcoming.length ? <ul className="home-discovery-grid">{upcoming.map(e => <li key={e.id}>
        <Link className="home-discovery-card" href={'/eventos/'+encodeURIComponent(e.id)}>
          <time className="home-discovery-chip" dateTime={e.starts_at}>{date.format(new Date(e.starts_at))}</time>
          <b>{e.title}</b>
          {(e.venue || e.town) && <span>{[e.venue,e.town].filter(Boolean).join(' · ')}</span>}
          <span className="home-discovery-action"><Tx text="Ver evento y boletos"/></span>
        </Link>
      </li>)}</ul> : <p className="home-discovery-empty">No hay eventos confirmados para mostrar este fin de semana.</p>}
    </section>
  );
}
