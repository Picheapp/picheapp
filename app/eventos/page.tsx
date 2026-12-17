import Agenda from '@/components/Agenda';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { Empty, Sec } from '@/components/Dash';
import Off from '@/components/Off';
import { featureOn, db, ftime, money } from '@/lib/auth';
import { TOWNS } from '@/lib/towns';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Eventos en Puerto Rico — Pichea', description: 'Conciertos, fiestas, ferias y actividades en Puerto Rico. Compra tus boletos en Pichea.' };

type E = { id: string; title: string; venue: string; town: string; starts_at: string; price: number; photo_url: string | null };

export default async function Eventos({ searchParams }: { searchParams: Promise<{ q?: string; town?: string }> }) {
  if (!(await featureOn('feature_events'))) return <Off name="Eventos" />;
  const { q = '', town = '' } = await searchParams;
  const queryText = q.trim().slice(0, 60);
  const selectedTown = Object.keys(TOWNS).find((t) => t.toLowerCase() === town.toLowerCase()) || '';
  const c = db();
  let items: E[] = [];
  if (c) {
    let request = c
      .from('events')
      .select('id,title,venue,town,starts_at,price,photo_url')
      .eq('status', 'approved')
      .gte('starts_at', new Date(Date.now() - 6 * 3600e3).toISOString());
    if (selectedTown) request = request.eq('town', selectedTown);
    const safe = queryText.replace(/[%,()*]/g, ' ').trim();
    if (safe) request = request.or(`title.ilike.%${safe}%,venue.ilike.%${safe}%,town.ilike.%${safe}%,description.ilike.%${safe}%`);
    const { data } = await request.order('starts_at', { ascending: true }).limit(100);
    items = (data as E[]) || [];
  }
  return (
    <>
      <header className="hero">
        <div className="row between">
          <h1 style={{ fontSize: 24 }}>Eventos</h1>
          <Link href="/panel/evento" className="icon-btn" aria-label="Publicar evento">
            <Icon name="plus" size={20} stroke={2.4} />
          </Link>
        </div>
        <p style={{ margin: 0, color: '#c9d4e3', fontSize: 14 }}>Conciertos, fiestas y actividades. Boletos con código QR.</p>
        <form className="event-filters" action="/eventos" role="search">
          <input name="q" defaultValue={queryText} placeholder="Busca evento o lugar" aria-label="Buscar eventos" />
          <select name="town" defaultValue={selectedTown} aria-label="Filtrar por pueblo">
            <option value="">Todos los pueblos</option>
            {Object.keys(TOWNS).sort((a, b) => a.localeCompare(b, 'es')).map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <button className="btn-s red" type="submit">Buscar</button>
          {(queryText || selectedTown) && <Link href="/eventos" className="event-clear">Quitar filtros</Link>}
        </form>
      </header>
      <Sec last>
        {items.length === 0 ? (
          <Empty cta={queryText || selectedTown ? { href: '/eventos', label: 'Quitar filtros' } : { href: '/panel/evento', label: 'Publicar un evento' }}>{queryText || selectedTown ? 'No encontramos eventos con esos filtros. Prueba con otro pueblo o palabra.' : 'Pronto verás los eventos aquí. ¿Organizas uno? Publícalo gratis.'}</Empty>
        ) : (
          <Agenda events key={JSON.stringify([queryText,selectedTown])} today={new Date(Date.now() - 4 * 3600e3).toISOString().slice(0,10)} entries={items.map(e => ({date:new Date(Date.parse(e.starts_at) - 4 * 3600e3).toISOString().slice(0,10)}))}>
            {items.map((e) => (
              <Link key={e.id} href={`/eventos/${e.id}`} className="ccard">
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
            ))}
          </Agenda>
        )}
      </Sec>
    </>
  );
}
