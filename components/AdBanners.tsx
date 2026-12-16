import type { Ad } from '@/lib/ads';

/** Banners patrocinados (Ads Manager). Cuentan impresiones con un pixel y clics vía /api/ad. */
export default function AdBanners({ ads }: { ads: Ad[] }) {
  if (!ads.length) return null;
  return (
    <div className="hscroll" style={{ gap: 10 }}>
      {ads.map((a) => (
        <a
          key={a.id}
          href={`/api/ad?c=${a.id}`}
          className="ad-banner"
          style={{ minWidth: ads.length > 1 ? '82%' : '100%', backgroundImage: a.image_url || a.photo ? `url(${a.image_url || a.photo})` : undefined }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <small>Patrocinado · {a.name}</small>
            <b>{a.headline}</b>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/ad?v=${a.id}`} alt="" width={1} height={1} style={{ position: 'absolute', opacity: 0 }} />
        </a>
      ))}
    </div>
  );
}
