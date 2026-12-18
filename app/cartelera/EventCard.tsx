import Link from 'next/link';
import type { EditorialEvent } from './events';

export function EditorialArtwork({ event }: { event: EditorialEvent }) {
  const symbol = { fiesta: '✺', jazz: '♪', gaming: '✦', verde: '❋' }[event.art];
  return (
    <div className={`ce-art ce-art--${event.art}`} aria-label="Ilustración editorial de PICHEA; no es una foto oficial" role="img">
      <span className="ce-art-symbol" aria-hidden="true">{symbol}</span>
      <span className="ce-art-label" aria-hidden="true">Arte editorial de PICHEA</span>
    </div>
  );
}

export function SourceButton({ event }: { event: EditorialEvent }) {
  return <a className="ce-source-link" href={event.url} target="_blank" rel="noopener noreferrer">Ver en {event.source} <span aria-hidden="true">↗</span></a>;
}

export default function EventCard({ event }: { event: EditorialEvent }) {
  return <article className="ce-card">
    <EditorialArtwork event={event} />
    <div className="ce-card-body">
      <p className="ce-kicker">{event.category} <span>·</span> {event.town}</p>
      <h2><Link href={`/cartelera/${event.slug}`}>{event.title}</Link></h2>
      <p className="ce-date">{event.date}{event.time ? ` · ${event.time}` : ''}</p>
      <p className="ce-venue">{event.venue}</p>
      <SourceButton event={event} />
    </div>
  </article>;
}
