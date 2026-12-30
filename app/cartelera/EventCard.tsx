import Link from 'next/link';
import type { EditorialEvent } from './events';
import { sourceAction } from './editorial-list';
import { editorialPhotos } from './editorial-photos';
import './cartelera.css';

export function EditorialArtwork({ event }: { event: EditorialEvent }) {
  if (event.poster) return (
    <figure className="ce-photo ce-poster">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={event.poster} alt={`Cartel de ${event.title}`} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
      <figcaption>Arte promocional de <a href={event.url} target="_blank" rel="noopener noreferrer">{event.source}</a></figcaption>
    </figure>
  );
  const photo = editorialPhotos[event.slug];
  if (photo) return (
    <figure className="ce-photo">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img loading="lazy" src={photo.path} alt={photo.caption} />
      <figcaption>{photo.caption}. <a href={photo.source} target="_blank" rel="noopener noreferrer">{photo.author} / Wikimedia Commons</a> · <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer">{photo.license}</a> · Foto redimensionada.</figcaption>
    </figure>
  );
  const symbol = { fiesta: '✺', jazz: '♪', gaming: '✦', verde: '❋' }[event.art];
  return (
    <div className={`ce-art ce-art--${event.art}`} aria-label="Ilustración editorial de PICHEA; no es una foto oficial" role="img">
      <span className="ce-art-symbol" aria-hidden="true">{symbol}</span>
      <span className="ce-art-label" aria-hidden="true">Arte editorial de PICHEA</span>
    </div>
  );
}

export function SourceButton({ event }: { event: EditorialEvent }) {
  const action = sourceAction(event);
  return <a className="ce-source-link" href={action.href} target="_blank" rel="noopener noreferrer">{action.label} <span aria-hidden="true">↗</span></a>;
}

export default function EventCard({ event }: { event: EditorialEvent }) {
  return <article className="ce-card">
    {event.poster ? <Link className="ce-poster-link" href={`/cartelera/${event.slug}`} aria-label={`Ver ${event.title}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={event.poster} alt={event.title} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
    </Link> : <EditorialArtwork event={event} />}
    <div className="ce-card-body">
      <p className="ce-kicker">Evento externo <span>·</span> {event.category} <span>·</span> {event.town}{event.poster && ` · ${event.source}`}</p>
      <h2><Link href={`/cartelera/${event.slug}`}>{event.title}</Link></h2>
      <p className="ce-date">{event.date}{event.time ? ` · ${event.time}` : ''}</p>
      <p className="ce-venue">{event.venue}</p>
      <SourceButton event={event} />
    </div>
  </article>;
}
