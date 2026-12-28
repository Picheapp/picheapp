'use client';
import { Children, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocale } from '@/components/I18n';

const SKIP = new Set(['FORM', 'SELECT', 'BUTTON', 'SCRIPT', 'STYLE', 'TEXTAREA']);
/** Texto visible de una fila, sin lo que vive en formularios (si no, "Nuevo" saldría en todas por el menú de etapas). */
function rowText(node: Node): string {
  if (node.nodeType === 3) return node.nodeValue || '';
  if (SKIP.has((node as Element).tagName)) return '';
  return Array.from(node.childNodes).map(rowText).join(' ');
}
/** La fila misma puede ser un formulario; por eso se empieza por lo que tiene adentro. */
const textOf = (row: Element) => Array.from(row.childNodes).map(rowText).join(' ');
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const stateOf = (row: Element) => row.querySelector('[data-state], .chip, .ops-pill')?.textContent?.trim() || '';

/** Lista de los paneles: buscador, filtro por estado y "Ver más". Las filas llegan ya dibujadas del servidor. */
export default function SmartList({ children, className = 'list', placeholder, per = 20, id }: { children: ReactNode; className?: string; placeholder?: string; per?: number; id?: string }) {
  const en = useLocale().locale === 'en';
  const box = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState('');
  const [state, setState] = useState('');
  const [limit, setLimit] = useState(per);
  const [states, setStates] = useState<[string, number][]>([]);
  const [found, setFound] = useState(-1);
  const total = Children.toArray(children).length;

  // Corre en cada dibujo: después de una acción del servidor las filas cambian y el filtro se aplica otra vez.
  useEffect(() => {
    const rows = Array.from(box.current?.children || []) as HTMLElement[];
    const counts = new Map<string, number>();
    for (const r of rows) { const s = stateOf(r); if (s) counts.set(s, (counts.get(s) || 0) + 1); }
    const next = counts.size > 1 && counts.size <= 8 ? [...counts].sort((a, b) => b[1] - a[1]) : [];
    if (JSON.stringify(next) !== JSON.stringify(states)) setStates(next);
    const active = next.some(([s]) => s === state) ? state : '';
    if (active !== state) setState(active);
    const words = plain(q).split(' ').filter(Boolean);
    let n = 0;
    for (const r of rows) {
      const text = words.length ? plain(textOf(r)) : '';
      const ok = (!active || stateOf(r) === active) && words.every((w) => text.includes(w));
      if (ok) n++;
      r.hidden = !ok || n > limit;
    }
    if (n !== found) setFound(n);
  });

  const reset = () => setLimit(per);
  return (
    <div className="sl">
      {total > 3 && (
        <div className="sl-bar">
          <label className="sl-search">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input type="search" value={q} onChange={(e) => { setQ(e.target.value); reset(); }} placeholder={placeholder || (en ? 'Search this list' : 'Buscar en esta lista')} aria-label={placeholder || (en ? 'Search this list' : 'Buscar en esta lista')} />
          </label>
          {states.length > 0 && (
            <div className="sl-states" role="group" aria-label={en ? 'Filter by status' : 'Filtrar por estado'}>
              <button type="button" aria-pressed={!state} onClick={() => { setState(''); reset(); }}>{en ? 'All' : 'Todos'} <em>{total}</em></button>
              {states.map(([s, n]) => <button type="button" key={s} aria-pressed={state === s} onClick={() => { setState(state === s ? '' : s); reset(); }}>{s} <em>{n}</em></button>)}
            </div>
          )}
        </div>
      )}
      <div ref={box} id={id} className={`${className} sl-list`}>{children}</div>
      {found === 0 && total > 0 && <p className="sl-none" role="status">{en ? 'Nothing matches that search.' : 'Nada coincide con esa búsqueda.'} <button type="button" onClick={() => { setQ(''); setState(''); reset(); }}>{en ? 'Clear filters' : 'Quitar filtros'}</button></p>}
      {found > limit && <button type="button" className="sl-more" onClick={() => setLimit(limit + per)}>{en ? `Show more (${found - limit})` : `Ver más (${found - limit})`}</button>}
    </div>
  );
}
