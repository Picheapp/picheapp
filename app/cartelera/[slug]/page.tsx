import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { EditorialArtwork, SourceButton } from '../EventCard';
import { events, isUpcoming } from '../events';

export const revalidate = 3600;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return events.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const event = events.find((item) => item.slug === slug);
  return event ? { title: `${event.title} | Cartelera PICHEA`, description: event.summary } : { title: 'Cartelera PICHEA' };
}

export default async function EditorialEventPage({ params }: Props) {
  const { slug } = await params;
  const event = events.find((item) => item.slug === slug);
  if (!event) notFound();
  return <>
    <TopBar title="Cartelera" back="/cartelera" />
    <div className="ce-main ce-detail">
      <article className="ce-card">
        <EditorialArtwork event={event} />
        <div className="ce-card-body">
          <p className="ce-kicker">{!isUpcoming(event) && "En archivo · "}{event.category} <span>·</span> {event.town}</p>
          <h2>{event.title}</h2>
          <p className="ce-date">{event.date}{event.time ? ` · ${event.time}` : ''}</p>
          <p className="ce-venue">{event.venue} · {event.town}</p>
          <p className="ce-summary">{event.summary}</p>
          <SourceButton event={event} />
        </div>
      </article>
      <p className="ce-disclosure">PICHEA no vende boletos para este evento. Confirma el horario y la disponibilidad con la fuente oficial.</p>
    </div>
  </>;
}
