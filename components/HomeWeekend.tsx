import { T,Tx,LocalDate } from './I18n';
import Link from 'next/link';
import { weekendEventRows, type HomeEditorialEvent, type HomeWeekendEvent } from '@/lib/home-weekend';
import './home-discovery.css';

export default function HomeWeekend({ events, editorial=[], full=false }: { events:HomeWeekendEvent[];editorial?:HomeEditorialEvent[];full?:boolean }) {
  const rows=weekendEventRows(events,editorial);
  const upcoming=full?rows:rows.slice(0,6);
  // Keep the home feed useful, and retain the full-page fallback.
  if (!upcoming.length&&!full) return null;
  return (
    <section className="section home-discovery" aria-labelledby="home-weekend-title">
      <div className="section-title">
        <h2 id="home-weekend-title"><T es={full?'Eventos este fin de semana':'Este fin de semana'} en={full?'Events this weekend':'This weekend'}/></h2>
        <Link href={full?'/eventos':'/fin-de-semana'}><T es={full?'Ver todos':'Ver planes'} en={full?'See all':'See plans'}/></Link>
      </div>
      {upcoming.length ? <ul className={full?'home-discovery-grid':'home-discovery-grid home-discovery-scroll'}>{upcoming.map(row => {
        if (row.kind==='editorial') {
          const e=row.event;
          return <li key={'editorial-'+e.slug}>
            <Link className="home-discovery-card" href={'/cartelera/'+encodeURIComponent(e.slug)}>
              <span className="home-discovery-chip"><T es="Evento externo" en="External event"/> · {e.source}</span>
              <b>{e.title}</b>
              <span>{e.town} · {e.venue}</span>
              <span>{e.date}{e.time?' · '+e.time:''}</span>
              <span className="home-discovery-action"><T es="Ver horarios y boletos" en="See schedule and tickets"/></span>
            </Link>
          </li>;
        }
        const e=row.event;
        return <li key={'native-'+e.id}>
          <Link className="home-discovery-card" href={'/eventos/'+encodeURIComponent(e.id)}>
            <span className="home-discovery-chip"><LocalDate value={e.starts_at}/></span>
            <b>{e.title}</b>
            {(e.venue || e.town) && <span>{[e.venue,e.town].filter(Boolean).join(' · ')}</span>}
            <span className="home-discovery-action"><Tx text="Ver evento y boletos"/></span>
          </Link>
        </li>;
      })}</ul> : <p className="home-discovery-empty"><T es="No hay eventos publicados para este fin de semana. Consulta la cartelera." en="No events are published for this weekend. Browse all events."/></p>}
    </section>
  );
}
