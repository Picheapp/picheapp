import type { ReactNode } from 'react';
import Link from 'next/link';
import Icon from './Icon';
import { Chip } from './Dash';
import { previewLinks } from '@/lib/business-preview';
import styles from './dashboard-business-card.module.css';

export type DashboardBusiness = Parameters<typeof previewLinks>[0] & {
  name: string;
  type?: string | null;
  town?: string | null;
  address?: string | null;
  about?: string | null;
  photo_url?: string | null;
  gallery?: string[] | null;
  views?: number | null;
};

export function DashboardBusinessGrid({ children }: { children: ReactNode }) {
  return <div className={styles.grid}>{children}</div>;
}

export default function DashboardBusinessCard({ business: l, badges, statusLabel, actions }: {
  business: DashboardBusiness;
  badges?: ReactNode;
  statusLabel?: string;
  actions?: ReactNode;
}) {
  const { publicHref, phoneHref, whatsappHref, websiteHref } = previewLinks(l);
  const photo = [l.photo_url, ...(Array.isArray(l.gallery) ? l.gallery : [])]
    .find((src) => typeof src === 'string' && /^https?:\/\//i.test(src.trim()))?.trim();
  return (
    <article className={styles.card} aria-label={l.name}>
      <div className={styles.cover}>
        <span className={styles.fallback}><Icon name="bag" size={26} /> Sin foto</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {photo && <img src={photo} alt="" loading="lazy" decoding="async" />}
      </div>
      <div className={styles.body}>
        <h3>{l.name}</h3>
        <p className={styles.meta}>{[l.type || 'Negocio', l.town].filter(Boolean).join(' · ')}</p>
        <div className={styles.badges}><Chip status={l.status} label={statusLabel} />{badges}</div>
        {l.views != null && <p className={styles.meta}>{new Intl.NumberFormat('es-PR').format(l.views)} vistas</p>}
        <details className={styles.details}>
          <summary><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg><span>Vista previa</span><span className={styles.chevron} aria-hidden="true">⌄</span></summary>
          <div className={styles.preview}>
            {!publicHref && <p className={styles.note}>Vista privada · El negocio no está publicado.</p>}
            {l.address && <p className={styles.meta}>{l.address}</p>}
            <p>{l.about?.trim() || 'Este negocio todavía no tiene una descripción.'}</p>
            {(phoneHref || whatsappHref || websiteHref) && <div className={styles.contacts} aria-label="Contacto">
              {phoneHref && <a href={phoneHref}>Llamar</a>}
              {whatsappHref && <a href={whatsappHref} target="_blank" rel="noreferrer">WhatsApp ↗</a>}
              {websiteHref && <a href={websiteHref} target="_blank" rel="noreferrer">Sitio web ↗</a>}
            </div>}
          </div>
        </details>
        <div className={styles.actions} aria-label={`Acciones para ${l.name}`}>
          <Link href={`/panel/editar/${encodeURIComponent(l.id)}`} className="btn-s ghost">Editar ficha</Link>
          {publicHref && <Link href={publicHref} target="_blank" rel="noreferrer" className="btn-s ghost">Ficha pública ↗</Link>}
          {actions}
        </div>
      </div>
    </article>
  );
}
