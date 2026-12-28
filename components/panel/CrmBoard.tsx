'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { moveCRM } from '@/app/actions/operations';
import Kanban, { type KCard } from './Kanban';

export type CrmCard = KCard & { follow: string | null; text: string };
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const plus = (day: string, n: number) => new Date(Date.parse(day + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const nice = (day: string) => new Date(day + 'T12:00:00Z').toLocaleDateString('es-PR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Tablero del CRM: buscador, filtro de seguimientos y fecha para llamar al soltar en "Seguimiento". */
export default function CrmBoard({ listing, stages, cards, today }: { listing: string; stages: [string, string][]; cards: CrmCard[]; today: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState('');
  const [only, setOnly] = useState(false);
  const [asking, setAsking] = useState<CrmCard | null>(null);
  const [day, setDay] = useState('');
  const [state, setState] = useState<'' | 'saving' | 'error'>('');
  useEffect(() => { if (asking) dialog.current?.showModal(); }, [asking]);

  const late = (c: CrmCard) => Boolean(c.follow && c.follow <= today && c.stage !== 'closed');
  const words = plain(q).split(/\s+/).filter(Boolean);
  const shown = cards.filter((c) => (!only || late(c)) && words.every((w) => plain(`${c.name} ${c.text}`).includes(w)));

  async function schedule(date: string) {
    if (!asking || !date) return;
    setState('saving');
    const ok = await moveCRM(listing, asking.id, 'followup', date).catch(() => false);
    if (!ok) return setState('error');
    dialog.current?.close();
    router.refresh();
  }

  return (
    <>
      <div className="zp-tools">
        <label className="sl-search"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en el tablero" aria-label="Buscar en el tablero" /></label>
        <div className="sl-states"><button type="button" aria-pressed={only} onClick={() => setOnly(!only)}>Toca seguimiento <em>{cards.filter(late).length}</em></button></div>
      </div>
      <Kanban
        stages={stages}
        cards={shown}
        what="un cliente"
        empty={q || only ? 'Nadie con ese filtro.' : 'Nadie en esta etapa.'}
        save={(c, to) => moveCRM(listing, c.id, to)}
        onMoved={(c, to) => { if (to !== 'followup') return; const card = cards.find((x) => x.id === c.id); if (card) { setDay(card.follow && card.follow >= today ? card.follow : ''); setState(''); setAsking(card); } }}
      />
      {asking && (
        <dialog ref={dialog} className="kb-dialog" aria-label="Fecha para dar seguimiento" onClose={() => setAsking(null)}>
          <b>¿Cuándo toca llamar a {asking.name}?</b>
          <p>Pichea te avisa ese día.{asking.follow && asking.follow >= today ? ` Ahora está para el ${nice(asking.follow)}.` : ''}</p>
          <div className="kb-days">
            {([['Mañana', 1], ['En 3 días', 3], ['En 1 semana', 7], ['En 1 mes', 30]] as const).map(([l, n]) => <button key={l} type="button" disabled={state === 'saving'} onClick={() => schedule(plus(today, n))}><b>{l}</b><small>{nice(plus(today, n))}</small></button>)}
          </div>
          <label className="kb-date">Otra fecha<input type="date" min={today} value={day} onChange={(e) => setDay(e.target.value)} /></label>
          {state === 'error' && <p className="kb-err" role="alert">No se pudo guardar la fecha. Trata otra vez.</p>}
          <div className="kb-row"><button type="button" onClick={() => dialog.current?.close()}>{asking.follow ? 'Dejar como está' : 'Sin fecha'}</button><button type="button" className="main" disabled={!day || day < today || state === 'saving'} onClick={() => schedule(day)}>{state === 'saving' ? 'Guardando…' : 'Guardar fecha'}</button></div>
        </dialog>
      )}
    </>
  );
}
