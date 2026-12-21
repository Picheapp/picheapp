import type { ReactNode } from 'react';
import Link from 'next/link';
import Icon, { type IconName } from '@/components/Icon';
import { agruparRegiones, type Region } from '@/lib/panel-regiones';
import styles from './business-overview.module.css';
import "@/components/stats.css";

type Tone = 'blue' | 'violet' | 'teal' | 'orange' | 'gray';
export function BusinessMetrics({ items }: { items: { label: string; value: ReactNode; hint?: string; good?: boolean; icon: IconName; tone: Tone }[] }) {
  return <div className={`st-big ${styles.metrics}`}>
    {items.map((m) => <div key={m.label} className={`st-card ${styles.metric}`} data-tone={m.tone}>
      <span className={styles.metricLabel}><i className={styles.icon}><Icon name={m.icon} size={19}/></i>{m.label}</span>
      <b>{m.value}</b>
      {m.hint && <small className={m.good === undefined ? '' : m.good ? 'up' : 'down'}>{m.hint}</small>}
    </div>)}
  </div>;
}

export function RegionLinks({ listings, selected, days }: { listings: Parameters<typeof agruparRegiones>[0]; selected?: Region | null; days?: number }) {
  const groups = agruparRegiones(listings);
  if (!groups.length) return null;
  const query = (reg?: Region) => {
    const p = new URLSearchParams();
    if (reg) p.set('region', reg);
    if (days) p.set('dias', String(days));
    return `/panel/estadisticas${p.size ? `?${p}` : ''}`;
  };
  return <div className={styles.regionCard}>
    <div className={styles.regionHead}><div><strong>Negocios por región</strong><p>Según el municipio de cada ficha, no la ubicación de tus visitantes.</p></div>
      {days && <Link href={query()} aria-current={!selected ? 'page' : undefined}>Todas</Link>}
    </div>
    <div className={styles.regions}>
      {groups.map((r) => <Link className={styles.region} data-tone={r.tone} key={r.region} href={query(r.region)} aria-current={selected === r.region ? 'page' : undefined}>
        <i className={styles.icon}><Icon name={r.icon} size={18}/></i><span><strong>{r.label}</strong><small>{r.count} {r.count === 1 ? 'ficha' : 'fichas'}</small></span>
        <Icon name="chevron" size={14}/>
      </Link>)}
    </div>
  </div>;
}

type HintKind = 'report' | 'map' | 'store';
function HintIllustration({ kind }: { kind: HintKind }) {
  return <svg className={styles.illustration} width="51" height="45" viewBox="0 0 54 48" fill="none" aria-hidden="true" focusable="false">
    <rect x="2" y="3" width="50" height="42" rx="12" fill="currentColor" fillOpacity=".13" />
    <circle cx="44" cy="10" r="3" fill="currentColor" fillOpacity=".32"/>
    {kind === 'report' && <>
      <path d="M14 36V14m0 22h27" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
      <rect x="18" y="26" width="5" height="8" rx="1.5" fill="currentColor" fillOpacity=".45"/>
      <rect x="26" y="20" width="5" height="14" rx="1.5" fill="currentColor" fillOpacity=".68"/>
      <rect x="34" y="14" width="5" height="20" rx="1.5" fill="currentColor"/>
    </>}
    {kind === 'map' && <>
      <path d="m12 20 10-4 10 4 10-4v19l-10 4-10-4-10 4V20Z" fill="#fff" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
      <path d="M22 16v19m10-15v19" stroke="currentColor" strokeOpacity=".32" strokeWidth="1.5"/>
      <path d="M34 16c0 4.7-7 10-7 10s-7-5.3-7-10a7 7 0 1 1 14 0Z" fill="currentColor"/>
      <circle cx="27" cy="16" r="2.3" fill="#fff"/>
    </>}
    {kind === 'store' && <>
      <rect x="15" y="23" width="24" height="15" rx="2" fill="#fff" stroke="currentColor" strokeWidth="1.5"/>
      <path d="M17 13h20l5 8v2c0 1.7-1.3 3-3 3-1.2 0-2.2-.7-2.7-1.6C35.8 25.3 34.7 26 33.5 26s-2.2-.7-2.7-1.6c-.5.9-1.6 1.6-2.8 1.6-1.2 0-2.3-.7-2.8-1.6-.5.9-1.5 1.6-2.7 1.6s-2.3-.7-2.8-1.6c-.5.9-1.5 1.6-2.7 1.6a3 3 0 0 1-3-3v-2l3-8Z" fill="currentColor"/>
      <path d="M26 38v-7h6v7m-13-7h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    </>}
  </svg>;
}

export function BusinessHint({ kind, title, children, href }: { kind: HintKind; title: string; children: ReactNode; href?: string }) {
  const inner = <><HintIllustration kind={kind}/><span><strong>{title}</strong><small>{children}</small></span>{href && <Icon name="chevron" size={17}/>}</>;
  return <div className={styles.hintSlot}>
    {href ? <Link href={href} data-kind={kind} className={styles.hint}>{inner}</Link> : <aside data-kind={kind} className={styles.hint}>{inner}</aside>}
  </div>;
}
