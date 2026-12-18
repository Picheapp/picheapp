import { adHref, type Ad } from '@/lib/ads';
import { CTA_LABEL } from '@/lib/adFormats';

/** Tarjetas patrocinadas (inicio y búsqueda). Cuentan vistas con un pixel y clics vía /api/ad. */
export default function AdBanners({ ads }: { ads: Ad[] }) {
  if (!ads.length) return null;
  return (
    <div className="hscroll" style={{ gap: 10 }}>
      {ads.map((a) => (
        <a
          key={a.id}
          href={adHref(a)}
          className="ad-banner"
          style={{ minWidth: ads.length > 1 ? '82%' : '100%', backgroundImage: a.image_url || a.photo ? `url(${a.image_url || a.photo})` : undefined }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <small>Patrocinado · {a.name}</small>
            <b>{a.headline}</b>
            {a.sub && <span style={{ fontSize: 13, opacity: 0.9 }}>{a.sub}</span>}
            {a.cta !== 'visit' && (
              <span style={{ alignSelf: 'flex-start', marginTop: 4, background: '#fff', color: '#F52235', borderRadius: 8, padding: '3px 9px', fontSize: 12, fontWeight: 800 }}>{CTA_LABEL[a.cta]}</span>
            )}
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/ad?v=${a.id}`} alt="" width={1} height={1} style={{ position: 'absolute', opacity: 0 }} />
        </a>
      ))}
    </div>
  );
}
