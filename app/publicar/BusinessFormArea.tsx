import type { ReactNode } from 'react';
import styles from './business-form-mobile.module.css';

export type Area = 'tipo' | 'datos' | 'ubicacion' | 'contacto' | 'media' | 'redes' | 'revisar' | 'horario' | 'amenidades' | 'reservas' | 'cuenta';

const paths: Record<Area, ReactNode> = {
  tipo: <><rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/></>,
  datos: <><path d="M3 10h18l-2-5H5l-2 5Zm1 0v9h16v-9M9 19v-5h6v5"/></>,
  ubicacion: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  contacto: <path d="M7 3H5a2 2 0 0 0-2 2c0 8.8 7.2 16 16 16a2 2 0 0 0 2-2v-2l-4-2-2 2a13 13 0 0 1-8-8l2-2-2-4Z"/>,
  media: <><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m3 16 5-4 4 3 4-5 5 5"/></>,
  redes: <><circle cx="5" cy="12" r="2.5"/><circle cx="18" cy="5" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m7.5 11 8-5m-8 7 8 5"/></>,
  revisar: <><rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/></>,
  horario: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  amenidades: <><path d="m12 3 1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8L12 3ZM19 15v5m-2.5-2.5h5"/></>,
  reservas: <><rect x="3" y="6" width="18" height="15" rx="2"/><path d="M7 3v6m10-6v6M3 11h18m-12 5 2 2 4-4"/></>,
  cuenta: <><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/></>,
};

export function AreaIcon({ area }: { area: Area }) {
  return <span className={styles.icon} aria-hidden="true"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" focusable="false">{paths[area]}</svg></span>;
}

export function BusinessFormArea({ area, title, children }: { area: Area; title?: string; children: ReactNode }) {
  return <div className={styles.area} data-form-area={area}>
    {title && <h3 className={styles.sectionTitle}><AreaIcon area={area}/>{title}</h3>}
    {children}
  </div>;
}

const hintArt: Partial<Record<Area, ReactNode>> = {
  datos: <><rect x="9" y="8" width="33" height="24" rx="5"/><path d="M15 25h20m-20-5h17m-17-5h10"/><path d="M46 6v8m-4-4h8M4 23v7m-3-4h6"/></>,
  ubicacion: <><path d="m3 15 9-4 12 4 12-4 12 4v17l-12-4-12 4-12-4-9 4Z"/><path d="M12 12v16m12-11v15m12-19v15"/><path d="M34 9c0 6-8 11-8 11s-8-5-8-11a8 8 0 1 1 16 0Z" fill="var(--bf-tint)"/><circle cx="26" cy="9" r="2.5"/></>,
  contacto: <><path d="M31 8h12a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5h-5l-5 4v-4h-2"/><rect x="5" y="3" width="23" height="32" rx="5"/><path d="M13 8h7m-5 22h3m17-13h8m-8 5h6"/></>,
  media: <><rect x="7" y="8" width="33" height="24" rx="5"/><path d="m8 26 9-7 6 4 7-8 9 9"/><circle cx="16" cy="15" r="2"/><path d="M44 3v9m-4-5h8"/></>,
  redes: <><rect x="6" y="7" width="34" height="25" rx="5"/><path d="M6 14h34m-26 7h15m-15 5h9"/><path d="M35 25c0-4 5-6 7-3l2 2m1-4 3 3c3 3 0 8-3 8h-3"/></>,
  horario: <><rect x="4" y="8" width="32" height="25" rx="5"/><path d="M4 15h32M12 5v6m15-6v6m-16 9h5m-5 6h8"/><circle cx="37" cy="25" r="11" fill="var(--bf-tint)"/><path d="M37 19v6l4 2"/></>,
  revisar: <><rect x="7" y="5" width="33" height="28" rx="5"/><path d="m14 14 3 3 6-6m-9 13 3 3 6-6m4-5h7m-7 10h7"/><path d="M46 4v8m-4-4h8"/></>,
  reservas: <><rect x="6" y="8" width="35" height="25" rx="5"/><path d="M6 15h35M15 5v6m17-6v6m-15 13 4 4 8-8"/><path d="M46 5v8m-4-4h8"/></>,
};

export function BusinessFormHint({ area, title, children }: { area: Area; title: string; children: ReactNode }) {
  return <aside className={styles.hint} data-form-area={area}>
    <svg viewBox="0 0 52 38" width="52" height="38" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {hintArt[area] ?? <g transform="translate(14 6)">{paths[area]}</g>}
    </svg>
    <div><strong>{title}</strong><p>{children}</p></div>
  </aside>;
}
