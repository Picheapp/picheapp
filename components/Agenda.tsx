'use client';

import { Children, useState, type ReactNode } from 'react';
import { addDays } from '@/lib/booking';
import styles from './Agenda.module.css';

type Entry = { date: string; end?: string | null; status?: string; business?: string };
const labels: Record<string, string> = { pending: 'Pendientes', confirmed: 'Confirmadas', cancelled: 'Canceladas' };
const dateOf = (day: string) => new Date(day + 'T12:00:00Z');
const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  dateOf(day).toLocaleDateString('es-PR', { ...options, timeZone: 'UTC' });
const includesDay = (entry: Entry, day: string) =>
  entry.date === day || (entry.date < day && !!entry.end && entry.end > day);

export default function Agenda({ entries, children, events = false, today }: {
  entries: Entry[]; children: ReactNode; events?: boolean; today: string;
}) {
  const [mode, setMode] = useState(events ? 'Lista' : 'Mes');
  const [anchor, setAnchor] = useState(events ? entries[0]?.date || today : today);
  const [selected, select] = useState('');
  const [status, setStatus] = useState('');
  const [business, setBusiness] = useState('');
  const cards = Children.toArray(children);
  const filtered = entries.map((entry, i) => ({ ...entry, card: cards[i] }))
    .filter(e => (!business || e.business === business) && (!status || e.status === status));
  const businesses = Array.from(new Set(entries.map(e => e.business).filter(Boolean)));
  const month = anchor.slice(0, 7) + '-01';
  const week = mode === 'Semana';
  const first = week ? addDays(anchor, -dateOf(anchor).getUTCDay()) : month;
  const next = week ? addDays(first, 7) : addDays(first, 32).slice(0, 7) + '-01';
  const length = (dateOf(next).getTime() - dateOf(first).getTime()) / 86400000;
  const visible = filtered.filter(e => mode === 'Lista' || (selected ? includesDay(e, selected) :
    e.date < next && (e.date >= first || !!e.end && e.end > first)));
  const short = (day: string) => format(day, { day:'numeric', month:'short' });
  function go(day: string) { setAnchor(day); select(''); }
  return <>
    <div className={styles.controls}>
      {['Mes','Semana','Lista'].map(m => <button key={m} type="button" aria-pressed={mode === m}
        onClick={() => { setMode(m); select(''); }}>{m}</button>)}
      {!events && <select aria-label="Estado de la reserva" value={status} onChange={e => setStatus(e.target.value)}>
        <option value="">Todos los estados</option>
        {Object.entries(labels).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
      </select>}
      {businesses.length > 1 && <select aria-label="Negocio" value={business} onChange={e => setBusiness(e.target.value)}>
        <option value="">Todos los negocios</option>
        {businesses.map(b => <option key={b} value={b}>{b}</option>)}
      </select>}
    </div>
    {mode !== 'Lista' && <div className={styles.box}>
      <div className={styles.controls}>
        <button aria-label="Anterior" onClick={() => go(addDays(first, -1))}>‹</button>
        <strong>{week ? short(first) + ' – ' + short(addDays(next,-1)) : format(first,{month:'long',year:'numeric'})}</strong>
        <button aria-label="Siguiente" onClick={() => go(next)}>›</button>
        <button onClick={() => { go(today); select(today); }}>Hoy</button>
      </div>
      <div className={styles.grid}>
        {['D','L','M','X','J','V','S'].map(d => <small key={d}>{d}</small>)}
        {Array.from({length}, (_, i) => {
          const date = addDays(first, i);
          const matches = filtered.filter(e => includesDay(e,date));
          return <button key={date} style={{gridColumnStart:i === 0 ? dateOf(first).getUTCDay()+1 : undefined}}
            aria-current={date === today ? 'date' : undefined} aria-pressed={selected === date}
            aria-label={format(date,{dateStyle:'full'}) + ', ' + matches.length + (events ? ' eventos' : ' reservas')}
            onClick={() => { setAnchor(date); select(selected === date ? '' : date); }}>
            {dateOf(date).getUTCDate()}
            {!!matches.length && <small data-pending={matches.some(e => e.status === 'pending')}>{matches.length}</small>}
          </button>;
        })}
      </div>
      {selected && <button className="btn-s ghost" onClick={() => select('')}>{short(selected)} · Quitar filtro</button>}
    </div>}
    <p className="sub" role="status">{visible.length} {events ? 'eventos' : 'reservas'}{!events && mode !== 'Lista' ? ' · Naranja indica pendientes' : ''}</p>
    {visible.length ? <div className="list">{visible.map(e => e.card)}</div> :
      <button className="btn-s ghost" onClick={() => { setMode('Lista'); setBusiness(''); setStatus(''); select(''); }}>Ver lista completa</button>}
  </>;
}
