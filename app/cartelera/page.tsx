import type { Metadata } from 'next';
import TopBar from '@/components/TopBar';
import EventCard from './EventCard';
import { events, isUpcoming } from './events';

import { pageMeta } from '@/lib/seo';

export const metadata: Metadata = pageMeta({
  title: 'Cartelera de Puerto Rico | PICHEA',
  description: 'Agenda editorial de PICHEA: conciertos, festivales y actividades en Puerto Rico con enlaces a las fuentes oficiales.',
  path: '/cartelera',
});

export const revalidate = 3600;

export default function Cartelera() {
  const now = Date.now();
  const upcoming = events.filter((event) => isUpcoming(event, now)).sort((a,b) => Date.parse(a.startsAt)-Date.parse(b.startsAt));
  return <>
    <TopBar title="Cartelera" back="/" />
    <div className="ce-main">
      <section className="ce-intro" aria-labelledby="ce-title">
        <p className="ce-kicker">PICHEA · Agenda editorial</p>
        <h2 id="ce-title">¿Qué hay para hacer?</h2>
        <p>Conciertos, festivales y actividades en Puerto Rico. Confirma el horario y la disponibilidad en la fuente oficial.</p>
      </section>
      <section aria-label="Próximos eventos" className="ce-grid">
        {upcoming.length ? upcoming.map((event) => <EventCard key={event.slug} event={event} />) : <p>No hay eventos próximos en la cartelera.</p>}
      </section>
      <p className="ce-disclosure">PICHEA no vende boletos para estos eventos. Los enlaces abren los sitios de las fuentes.</p>
    </div>
  </>;
}
