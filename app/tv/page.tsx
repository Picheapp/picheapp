import Link from 'next/link';
import TopBar from '@/components/TopBar';
import { Empty, Sec } from '@/components/Dash';
import { getListings } from '@/lib/db';
import TvSlider from '@/components/TvSlider';
import { byShow, getTvVideos } from '@/lib/tv';

export const revalidate = 300;
import { pageMeta } from '@/lib/seo';
export const metadata = pageMeta({ title: 'Pichea TV — Pichea', description: 'Entrevistas, podcasts y videos de negocios de Puerto Rico.', path: '/tv' });

function yt(url: string | null | undefined) {
  const m = (url || '').match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

export default async function TV() {
  const vids = (await getListings({ mergeDuplicates: true })).map((l) => ({ l, id: yt(l.video_url) })).filter((x) => x.id);
  const tv = (await getTvVideos()).videos;
  return (
    <>
      <TopBar title="Pichea TV" back="/" />
      <Sec>
        <div className="panel" style={{ background: 'linear-gradient(135deg,#000 0%,#2b0508 100%)', color: '#fff', border: 0 }}>
          <span className="tv-badge" style={{ alignSelf: 'flex-start' }}>
            TV
          </span>
          <h2 style={{ margin: 0, fontSize: 24 }}>Pichea TV</h2>
          <p style={{ margin: 0, color: '#d4d4d4' }}>Entrevistas y podcasts con los negocios y la gente que mueve a Puerto Rico.</p>
        </div>
      </Sec>
      <Sec><nav aria-label="Programas de Pichea TV" style={{display:'flex',gap:8,flexWrap:'wrap'}}>
        {byShow(tv).map((g,i)=><a className="btn-s ghost" style={{minHeight:44}} key={g.show} href={'#programa-'+i}>{g.show}</a>)}
        <a className="btn-s ghost" style={{minHeight:44}} href="#videos-locales">Videos de negocios</a>
      </nav></Sec>
      {byShow(tv).map((g,i) => (
        <Sec key={g.show}><div id={'programa-'+i} style={{scrollMarginTop:96}}/>
          <TvSlider items={g.videos.map((v) => ({ id: v.id, youtube_id: v.youtube_id, title: v.title, listing: v.listing ? { id: v.listing.id, name: v.listing.name } : null }))} title={g.show} more={null} />
        </Sec>
      ))}
      <div id="videos-locales" style={{scrollMarginTop:96}}/><Sec title="Videos de los negocios" last>
        {vids.length === 0 ? (
          <Empty cta={{ href: '/panel?tab=negocios', label: 'Añadir video a mi negocio' }}>
            Aquí saldrán los videos de los negocios. Los dueños pueden añadir un enlace de YouTube desde su panel.
          </Empty>
        ) : (
          <div className="list">
            {vids.map(({ l, id }) => (
              <div key={l.id} className="ccard">
                <div style={{ position: 'relative', paddingTop: '56.25%', background: '#000' }}>
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${id}`}
                    title={l.name}
                    loading="lazy"
                    allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
                  />
                </div>
                <Link href={`/negocio/${l.id}`} className="bd">
                  <b>{l.name}</b>
                  <span>
                    {l.type} · {l.town}
                  </span>
                </Link>
              </div>
            ))}
          </div>
        )}
      </Sec>
    </>
  );
}
