import Link from 'next/link';
import TopBar from '@/components/TopBar';
import { Empty, Sec } from '@/components/Dash';
import { getListings } from '@/lib/db';
import TvSlider from '@/components/TvSlider';
import { getTvVideos } from '@/lib/tv';

export const revalidate = 300;
export const metadata = { title: 'Pichea TV — Pichea', description: 'Videos de negocios y lugares de Puerto Rico.' };

function yt(url: string | null | undefined) {
  const m = (url || '').match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

export default async function TV() {
  const vids = (await getListings()).map((l) => ({ l, id: yt(l.video_url) })).filter((x) => x.id);
  const tv = (await getTvVideos()).videos;
  return (
    <>
      <TopBar title="Pichea TV" back="/market" />
      {tv.length > 0 && (
        <Sec>
          <TvSlider items={tv.map((v) => ({ id: v.id, youtube_id: v.youtube_id, title: v.title, listing: v.listing ? { id: v.listing.id, name: v.listing.name } : null }))} title="Entrevistas y podcasts" more={null} />
        </Sec>
      )}
      <Sec title="Videos de los negocios" last>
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
