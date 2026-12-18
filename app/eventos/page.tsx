import Link from 'next/link';
import Icon from '@/components/Icon';
import { Empty, Sec } from '@/components/Dash';
import Off from '@/components/Off';
import EventCard from '@/app/cartelera/EventCard';
import { events as editorialEvents } from '@/app/cartelera/events';
import { sortUpcomingEvents } from '@/app/cartelera/editorial-list';
import { featureOn, db, ftime, money } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Eventos en Puerto Rico — Pichea', description: 'Conciertos, fiestas, ferias y actividades en Puerto Rico. Descubre qué viene y encuentra el enlace oficial de cada evento.' };

type E = { id: string; title: string; venue: string; town: string; starts_at: string; price: number; photo_url: string | null };

export default async function Eventos() {
  if (!(await featureOn('feature_events'))) return <Off name="Eventos" />;
  const c = db();
  let items: E[] = [];
  if (c) {
    const { data } = await c
      .from('events')
      .select('id,title,venue,town,starts_at,price,photo_url')
      .eq('status', 'approved')
      .gte('starts_at', new Date(Date.now() - 6 * 3600e3).toISOString())
      .order('starts_at', { ascending: true })
      .limit(100);
    items = (data as E[]) || [];
  }
  const rows = sortUpcomingEvents(items, editorialEvents);
  return (
    <>
      <header className="hero">
        <div className="row between">
          <h1 style={{ fontSize: 24 }}>Eventos</h1>
          <Link href="/panel/evento" className="icon-btn" aria-label="Publicar evento">
            <Icon name="plus" size={20} stroke={2.4} />
          </Link>
        </div>
        <p style={{ margin: 0, color: '#c9d4e3', fontSize: 14 }}>Conciertos, fiestas y actividades. Los eventos externos enlazan a la página oficial del vendedor.</p>
      </header>
      <Sec last>
        {rows.length === 0 ? (
          <Empty cta={{ href: '/panel/evento', label: 'Publicar un evento' }}>Pronto verás los eventos aquí. ¿Organizas uno? Publícalo gratis.</Empty>
        ) : (
          <div className="list events-mixed">
            {rows.map((row) => {
              if (row.kind === 'editorial') return <EventCard key={`editorial-${row.event.slug}`} event={row.event} />;
              const e = row.event;
              return (
              <Link key={`native-${row.event.id}`} href={`/eventos/${e.id}`} className="ccard">
                <div className="ph" style={e.photo_url ? { backgroundImage: `url(${e.photo_url})`, aspectRatio: '16/9' } : { background: '#F1E8FD', color: '#6B21A8', aspectRatio: '16/9' }}>
                  {!e.photo_url && 'TIX'}
                </div>
                <div className="bd">
                  <span style={{ color: '#F52235', fontWeight: 800, fontSize: 12, textTransform: 'capitalize' }}>{ftime(e.starts_at)}</span>
                  <b style={{ fontSize: 16 }}>{e.title}</b>
                  <span>
                    {e.venue}
                    {e.town ? ` · ${e.town}` : ''} · {Number(e.price) > 0 ? money(e.price) : 'Gratis'}
                  </span>
                </div>
              </Link>
              );
            })}
          </div>
        )}
      </Sec>
    </>
  );
}
