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
