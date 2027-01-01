import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import JsonLd from '@/components/JsonLd';
import { EditorialArtwork, SourceButton } from '../EventCard';
import { events, isUpcoming } from '../events';
import { editorialPhotos } from '../editorial-photos';
import { pageMeta } from '@/lib/seo';
import { publicUrl } from '@/lib/public-sections';

export const revalidate = 3600;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return events.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const event = events.find((item) => item.slug === slug);
  if (!event) return { title: 'Cartelera PICHEA' };
  const photo = editorialPhotos[event.slug];
  return pageMeta({
    title: `${event.title} | Cartelera PICHEA`,
    description: event.summary,
    path: `/cartelera/${encodeURIComponent(event.slug)}`,
    image: photo?.path || '/og-default.png',
    imageAlt: photo?.caption || event.title,
  });
}

export default async function EditorialEventPage({ params }: Props) {
  const { slug } = await params;
  const event = events.find((item) => item.slug === slug);
  if (!event) notFound();
  return <>
    <TopBar title={event.title} back="/cartelera" />
    <JsonLd
      data={{
        '@context': 'https://schema.org',
        '@type': 'Event',
        name: event.title,
        description: event.summary,
        startDate: event.startsAt,
        endDate: event.endsAt,
        eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        eventStatus: 'https://schema.org/EventScheduled',
        url: publicUrl(`/cartelera/${encodeURIComponent(event.slug)}`),
        image: editorialPhotos[event.slug] ? publicUrl(editorialPhotos[event.slug].path) : undefined,
        location: { '@type': 'Place', name: event.venue, address: { '@type': 'PostalAddress', addressLocality: event.town, addressRegion: 'PR', addressCountry: 'US' } },
        organizer: { '@type': 'Organization', name: event.source, url: event.url },
      }}
    />
    <div className="ce-main ce-detail">
      <article className="ce-card">
        <EditorialArtwork event={event} />
        <div className="ce-card-body">
          <p className="ce-kicker">{!isUpcoming(event) && "En archivo · "}{event.category} <span>·</span> {event.town}</p>
          <p className="ce-event-title">{event.title}</p>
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
