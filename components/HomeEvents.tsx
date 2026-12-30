import { T,Tx } from './I18n';
import Link from 'next/link';
import { editorialPhotos } from '@/app/cartelera/editorial-photos';
import { sortUpcomingEvents } from '@/app/cartelera/editorial-list';
import { events as editorialEvents } from '@/app/cartelera/events';
import { ftime } from '@/lib/auth';

type Native = { id:string; title:string; starts_at:string; venue:string|null; town:string|null; photo_url:string|null };
const count = 8;

export default function HomeEvents({ events }: { events:Native[] }) {
  const now = Date.now();
  const rows = sortUpcomingEvents(events.filter(e => Date.parse(e.starts_at) >= now), editorialEvents, now).slice(0,count);
  return (
    <section className="section" aria-labelledby="home-events-title">
      <div className="section-title">
        <h2 id="home-events-title"><Tx text="Eventos y conciertos"/></h2>
        <Link href="/eventos"><Tx text="Ver todos"/></Link>
      </div>
      {rows.length ? <div className="hscroll home-desktop-tiles home-event-tiles">
        {rows.map(row => {
          if (row.kind === 'native') {
            const e = row.event;
            return <Link key={'native-'+e.id} href={'/eventos/'+encodeURIComponent(e.id)} className="ev-card">
              <div className={e.photo_url ? "ev-ph" : "ev-ph ev-ph-missing"} role={e.photo_url ? 'img' : undefined} aria-label={e.photo_url ? e.title : undefined}
                style={e.photo_url ? {backgroundImage:`url(${e.photo_url})`} : {display:'grid',placeItems:'center',color:'white'}}>
                {!e.photo_url && <span aria-hidden="true"><Tx text="Evento"/></span>}
              </div>
              <div className="ev-body"><span><Tx text="En Pichea"/></span><b>{e.title}</b><span>{ftime(e.starts_at)}</span>
                {(e.town || e.venue) && <span>{e.town || e.venue}</span>}
              </div>
            </Link>;
          }
          const e = row.event;
          const photo = e.poster ? undefined : editorialPhotos[e.slug];
          const cover = e.poster || photo?.path;
          return <article key={'editorial-'+e.slug} className="ev-card">
            <Link href={'/cartelera/'+encodeURIComponent(e.slug)}>
              <div className={cover ? "ev-ph" : "ev-ph ev-ph-missing"} style={!cover ? {display:'grid',placeItems:'center',color:'white'} : undefined}>
                {cover ? <img src={cover} alt={photo?.caption || e.title} loading="lazy" referrerPolicy="no-referrer" style={{display:'block',width:'100%',height:'100%',objectFit:e.poster?'contain':'cover',background:'#101422'}} /> :
                  <span aria-hidden="true">{e.category}</span>}
              </div>
              <div className="ev-body"><span>Evento externo · {e.source}</span><b>{e.title}</b>
                <span>{e.date}{e.time ? ' · '+e.time : ''}</span><span>{e.town}</span>
              </div>
            </Link>
            {photo && <div style={{padding:'0 12px 10px',fontSize:10,lineHeight:1.3,color:'var(--muted)'}}>
              {photo.caption}. <a href={photo.source} target="_blank" rel="noopener noreferrer">{photo.author} / Wikimedia Commons</a> · <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer">{photo.license}</a> · Encuadre ajustado.
            </div>}
          </article>;
        })}
      </div> : <p className="sub">Por ahora no tenemos eventos próximos para mostrar. Consulta la cartelera para ver actualizaciones.</p>}
    </section>
  );
}
