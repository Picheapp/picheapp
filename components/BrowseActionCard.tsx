import Link from 'next/link';
import type { ReactNode } from 'react';
import styles from './BrowseActionCard.module.css';

export type BrowseCardKind = 'business' | 'service' | 'event' | 'offer' | 'classified' | 'rental';
const kinds: Record<BrowseCardKind, [string, string]> = {
  business: ['Negocio', 'Ver negocio'], service: ['Servicio', 'Ver servicio'], event: ['Evento', 'Ver evento'],
  rental: ['Alquiler', 'Ver alquiler'],
  offer: ['Oferta', 'Ver oferta'], classified: ['Clasificado', 'Ver anuncio'],
};
type Props = {
  kind: BrowseCardKind; href: string; title: string; town?: string | null; photo?: string | null;
  status?: ReactNode; price?: string | null; action?: string; badge?: string; description?: string;
};

function allowedUri(uri: string | null | undefined) {
  if (!uri || /[\\\s\u0000-\u001f]/.test(uri)) return undefined;
  if (uri.startsWith('/') && !uri.startsWith('//')) return uri;
  try {
    const u = new URL(uri);
    return (u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password ? uri : undefined;
  } catch { return undefined; }
}

export default function BrowseActionCard({ kind, href, title, town, photo, status, price, action, badge, description }: Props) {
  const [label, defaultAction] = kinds[kind];
  const safeHref = allowedUri(href);
  const safePhoto = allowedUri(photo);
  const content = (
    <>
      <div className={styles.media} data-kind={kind}>
        {safePhoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={safePhoto} alt="" loading="lazy" decoding="async" />
        ) : <span aria-hidden="true">{label}</span>}
        {badge && kind === 'rental' && <span className={styles.photoBadge}>{badge}</span>}
      </div>
      <div className={styles.body}>
        <div className={styles.topline}><span>{label}</span>{badge && kind !== 'rental' && <span className={styles.badge}>{badge}</span>}</div>
        <strong className={styles.title}>{title}</strong>
        {town && <span className={styles.place}>{town}</span>}
        {description && <span className={styles.place}>{description}</span>}
        {status && <span className={styles.status}>{status}</span>}
        <div className={styles.bottom}>
          {price && <strong className={styles.price}>{price}</strong>}
          {safeHref && <span className={styles.action}>{action || defaultAction}<span aria-hidden="true"> →</span></span>}
        </div>
      </div>
    </>
  );
  return safeHref ? <Link href={safeHref} className={styles.card} data-kind={kind}>{content}</Link> : <div className={styles.card} data-kind={kind}>{content}</div>;
}
