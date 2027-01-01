import { publicUrl, siteSections } from '@/lib/public-sections';
import {T,Tx,LanguageToggle,LocalDate} from '@/components/I18n';
import Link from 'next/link';
import Icon from '@/components/Icon';
import BrowseActionCard from '@/components/BrowseActionCard';
import { Empty, Sec } from '@/components/Dash';
import Off from '@/components/Off';
import EventCard from '@/app/cartelera/EventCard';
import { events as editorialEvents } from '@/app/cartelera/events';
import { sortUpcomingEvents } from '@/app/cartelera/editorial-list';
import { guidePaths } from '@/lib/editorial-guides';
import { featureOn, db, ftime, money } from '@/lib/auth';

export const dynamic = 'force-dynamic';
import { pageMeta } from '@/lib/seo';
export const metadata = pageMeta({ title: 'Eventos en Puerto Rico — Pichea', description: siteSections.find(s => s.path === '/eventos')?.description, path: '/eventos' });

type E = { id: string; title: string; venue: string; town: string; starts_at: string; price: number; photo_url: string | null };

export default async function Eventos({searchParams}:{searchParams:Promise<{dia?:string;pueblo?:string}>}) {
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
  const catalog = sortUpcomingEvents(items, editorialEvents);
  const filters=await searchParams;
  const towns=Array.from(new Set(catalog.map(x=>x.event.town).filter(Boolean))).sort((a,b)=>a.localeCompare(b,'es'));
  const town=towns.find(x=>x===filters.pueblo)||'';
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Puerto_Rico'}).format(new Date());
  const day=typeof filters.dia==='string' && /^\d{4}-\d{2}-\d{2}$/.test(filters.dia) && filters.dia>=today ? filters.dia : '';
  const start=Date.parse(day+'T00:00:00-04:00');
  const rows=catalog.filter(r=>(!town||r.event.town===town)&&(!day||(r.date<start+86400000&&(r.kind==='editorial'?Date.parse(r.event.endsAt)>start:r.date>=start))));
  return (
    <>
      <header className="hero">
        <div className="row between">
          <h1 style={{ fontSize: 24 }}><Tx text="Eventos"/></h1><LanguageToggle className="locale-mobile"/>
          <Link href="/panel/evento" className="icon-btn" aria-label="Publicar evento">
            <Icon name="plus" size={20} stroke={2.4} />
          </Link>
        </div>
        <p style={{ margin: 0, color: '#c9d4e3', fontSize: 14 }}><T es="Conciertos, fiestas y actividades. Los eventos externos enlazan a la página oficial del vendedor." en="Concerts, parties and activities. External events link to the official seller’s website."/></p>
      </header>
      <Sec last>
        <p className="row" style={{flexWrap:'wrap',gap:12}}><Link className="btn-s" href="/mapa?categoria=eventos-agenda"><T es="Ver eventos en el mapa" en="Map events" /></Link><Link href={guidePaths.weekend}><T es="Ver la agenda de este fin de semana" en="See this weekend’s event guide" /></Link></p>
        <form action="/eventos" className="row" style={{gap:10,flexWrap:'wrap',alignItems:'end',marginBlock:16}}>
          <label className="field">Pueblo<select name="pueblo" defaultValue={town}><option value="">Todo Puerto Rico</option>{towns.map(t=><option key={t}>{t}</option>)}</select></label>
          <label className="field">Fecha<input type="date" name="dia" min={today} defaultValue={day}/></label>
          <button type="submit" className="btn-s" style={{minHeight:44}}>Filtrar</button>
          {(day||town)&&<Link className="btn-s ghost" href="/eventos">Quitar filtros</Link>}
        </form>
        {!rows.length && (day||town) ? <Empty cta={{href:'/eventos',label:'Ver todos los eventos'}}>No encontramos eventos con estos filtros.</Empty> : rows.length === 0 ? (
          <Empty cta={{ href: '/panel/evento', label: 'Publicar un evento' }}>Pronto verás los eventos aquí. ¿Organizas uno? Publícalo gratis.</Empty>
        ) : (
          <div className="list events-mixed">
            {rows.map((row) => {
              if (row.kind === 'editorial') return <EventCard key={`editorial-${row.event.slug}`} event={row.event} />;
              const e = row.event;
              return (
              <BrowseActionCard key={`native-${e.id}`} kind="event" href={`/eventos/${e.id}`}
                title={e.title} photo={e.photo_url} town={e.town} description={e.venue}
                status={<LocalDate value={e.starts_at} />} price={Number(e.price) > 0 ? money(e.price) : 'Gratis'}
                action="Ver evento" />
              );
            })}
          </div>
        )}
      </Sec>
    </>
  );
}
