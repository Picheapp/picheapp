import type { FormatKey } from '@/lib/adFormats';
import { CTA_LABEL } from '@/lib/adFormats';

type P = { format: FormatKey; headline?: string; sub?: string; image?: string | null; name?: string; cta?: string; small?: boolean };

/** Dibujo de un teléfono con Pichea que marca en rojo dónde sale el anuncio. Si se le pasa el texto, lo muestra dentro. */
export default function AdMock({ format, headline, sub, image, name, cta = 'visit', small }: P) {
  const title = headline || 'Tu anuncio aquí';
  const btn = CTA_LABEL[cta] || 'Ver más';
  const bg = image ? { backgroundImage: `url(${image})` } : undefined;
  const Ad = ({ cls }: { cls: string }) => (
    <div className={`am-ad v-${cls}${image ? ' img' : ''}`} style={bg}>
      <span className="am-k">Patrocinado{name ? ` · ${name}` : ''}</span>
      <span className="am-t">{title}</span>
      {sub && cls !== 'bar' && <span className="am-s">{sub}</span>}
      <span className="am-b">{btn}</span>
    </div>
  );
  const Lines = ({ n = 3 }: { n?: number }) => (
    <>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} className="am-line" style={{ width: `${90 - i * 18}%` }} />
      ))}
    </>
  );
  const Cards = ({ n = 2 }: { n?: number }) => (
    <div className="am-cards">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} />
      ))}
    </div>
  );
  return (
    <div className={`am-phone${small ? ' small' : ''}`} aria-label={`Así se ve: ${title}`}>
      <div className="am-notch" />
      <div className="am-screen">
        {format === 'bar' && <Ad cls="bar" />}
        <div className="am-top">
          <b>PICHEA</b>
          <i />
        </div>
        {format === 'full' && (
          <div className="am-full">
            <span className="am-x">✕</span>
            <Ad cls="full" />
          </div>
        )}
        {format === 'hero' ? (
          <div className="am-hero-wrap">
            <i className="am-search" />
            <Ad cls="hero" />
          </div>
        ) : format === 'search' ? (
          <div className="am-pad">
            <i className="am-search on" />
            <Ad cls="card" />
            <Cards n={3} />
          </div>
        ) : format === 'listing' ? (
          <div className="am-pad">
            <i className="am-photo" />
            <Lines n={3} />
            <small className="am-cap">Te puede interesar</small>
            <Ad cls="card" />
          </div>
        ) : (
          <>
            <div className="am-hero-wrap dim">
              <i className="am-search" />
              <i className="am-hero" />
            </div>
            <div className="am-pad">
              {format === 'page' && <Ad cls="page" />}
              <div className="am-dots">
                {Array.from({ length: 5 }, (_, i) => (
                  <i key={i} />
                ))}
              </div>
              {format === 'home' && <Ad cls="card" />}
              <Cards n={2} />
            </div>
          </>
        )}
        <div className="am-nav">
          {Array.from({ length: 5 }, (_, i) => (
            <i key={i} className={i === 2 ? 'plus' : ''} />
          ))}
        </div>
      </div>
    </div>
  );
}
