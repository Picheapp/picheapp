import type { ReactNode } from 'react';
import './stats.css';

/** Barras por día (una sola serie). Pasa el cursor o toca una barra para ver el número. */
export function DayChart({ data, title, unit, tone = 'red' }: { data: { day: string; label: string; value: number }[]; title: string; unit: string; tone?: 'red' | 'ink' }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((n, d) => n + d.value, 0);
  const every = data.length <= 7 ? 1 : data.length <= 31 ? 5 : 15;
  return (
    <figure className={`st-chart ${tone}`}>
      <figcaption>
        <span>{title}</span>
        <b>
          {total.toLocaleString('es-PR')} {unit}
        </b>
      </figcaption>
      <div className="st-plot" role="img" aria-label={`${title}: ${data.map((d) => `${d.label} ${d.value}`).join(', ')}`}>
        <div className="st-grid">
          <span>{max}</span>
          <span>{Math.round(max / 2)}</span>
          <span>0</span>
        </div>
        <div className="st-bars" style={{ gridTemplateColumns: `repeat(${data.length}, 1fr)` }}>
          {data.map((d) => (
            <div key={d.day} className="st-col" tabIndex={0}>
              <i style={{ height: `${(d.value / max) * 100}%` }} />
              <em className="st-tip">
                {d.label}: {d.value.toLocaleString('es-PR')}
              </em>
            </div>
          ))}
        </div>
      </div>
      <div className="st-x" style={{ gridTemplateColumns: `repeat(${data.length}, 1fr)` }}>
        {data.map((d, i) => (
          <span key={d.day}>{i % every === 0 || i === data.length - 1 ? d.label : ''}</span>
        ))}
      </div>
    </figure>
  );
}

/** Barras horizontales con etiqueta y número (acciones, búsquedas, pueblos). */
export function HBars({ items, empty }: { items: { label: ReactNode; n: number; hint?: string }[]; empty?: ReactNode }) {
  if (!items.length) return <p className="st-empty">{empty || 'Todavía no hay datos.'}</p>;
  const max = Math.max(1, ...items.map((i) => i.n));
  return (
    <div className="st-hbars">
      {items.map((it, i) => (
        <div key={i} className="st-hrow" title={it.hint}>
          <span className="st-hl">{it.label}</span>
          <span className="st-ht">
            <i style={{ width: `${Math.max(2, (it.n / max) * 100)}%` }} />
          </span>
          <b>{it.n.toLocaleString('es-PR')}</b>
        </div>
      ))}
    </div>
  );
}

/** Números grandes arriba del panel. */
export function BigStats({ items }: { items: { label: string; value: ReactNode; hint?: string; good?: boolean }[] }) {
  return (
    <div className="st-big">
      {items.map((k) => (
        <div key={k.label} className="st-card">
          <span>{k.label}</span>
          <b>{k.value}</b>
          {k.hint && <small className={k.good === undefined ? '' : k.good ? 'up' : 'down'}>{k.hint}</small>}
        </div>
      ))}
    </div>
  );
}

/** Selector de periodo (7, 30, 90 días). */
export function PeriodTabs({ base, days, extra = {} }: { base: string; days: number; extra?: Record<string, string | undefined> }) {
  const q = (d: number) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(extra)) if (v) p.set(k, v);
    p.set('dias', String(d));
    return `${base}?${p.toString()}`;
  };
  return (
    <div className="st-period" role="tablist" aria-label="Periodo">
      {[7, 30, 90].map((d) => (
        <a key={d} href={q(d)} className={d === days ? 'on' : ''} role="tab" aria-selected={d === days}>
          {d} días
        </a>
      ))}
    </div>
  );
}
