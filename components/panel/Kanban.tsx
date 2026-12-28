'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type PointerEvent as RPointer } from 'react';

export type KCard = { id: string; name: string; detail: string; stage: string; href: string; value?: number; badge?: string; tone?: 'warn' | 'ok'; links?: { label: string; href: string; external?: boolean }[] };
type Drag = { card: KCard; el: HTMLElement; id: number; x: number; y: number; dx: number; dy: number; w: number; on: boolean; touch: boolean; timer?: number };

const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: n % 1 ? 2 : 0 });

/** Kanban de los paneles (clientes y pedidos). Con mouse se arrastra al momento; en el celular se deja el dedo puesto un instante,
    para que deslizar siga moviendo la página. Cada tarjeta tiene además un menú "Mover a", que sirve con teclado y lector de pantalla.
    - `save` guarda y dice si se pudo. - `allow` limita a qué columnas puede ir. - `ask` pide confirmar antes de mover. */
export default function Kanban({ stages, cards, save, allow = () => true, ask, undo = true, onMoved, done, what, empty }: {
  stages: [string, string][]; cards: KCard[]; save: (card: KCard, to: string) => Promise<boolean>;
  allow?: (from: string, to: string) => boolean; ask?: (card: KCard, to: string) => { title: string; text: string; ok: string } | null;
  undo?: boolean; onMoved?: (card: KCard, to: string) => void; done?: (card: KCard, to: string) => string; what: string; empty: string;
}) {
  const router = useRouter();
  const board = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const moved = useRef(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const [local, setLocal] = useState<Record<string, { stage: string; at: number }>>({});
  const [held, setHeld] = useState<{ card: KCard; w: number } | null>(null);
  const [over, setOver] = useState('');
  const [note, setNote] = useState<{ text: string; undo?: { card: KCard; to: string }; bad?: boolean } | null>(null);
  const [asking, setAsking] = useState<{ card: KCard; to: string; title: string; text: string; ok: string } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (asking) dialog.current?.showModal(); }, [asking]);
  const stageOf = (c: KCard) => local[c.id]?.stage ?? c.stage;
  const label = (k: string) => stages.find(([s]) => s === k)?.[1] ?? k;

  function move(card: KCard, to: string, undoing = false, sure = false) {
    const from = stageOf(card);
    if (from === to) return;
    if (!undoing && !allow(from, to)) { setNote({ text: `No se puede pasar de ${label(from)} a ${label(to)}.`, bad: true }); return; }
    const q = !undoing && !sure ? ask?.(card, to) : null;
    if (q) { setAsking({ card, to, ...q }); return; }
    const at = Date.now();
    setLocal((m) => ({ ...m, [card.id]: { stage: to, at } }));
    setNote({ text: undoing ? `${card.name} volvió a ${label(to)}` : done?.(card, to) ?? `${card.name} pasó a ${label(to)}`, undo: undoing || !undo ? undefined : { card, to: from } });
    if (!undoing) onMoved?.(card, to);
    // En fila: si se mueve dos veces seguidas, gana el último movimiento.
    queue.current = queue.current.then(async () => {
      const ok = await save(card, to).catch(() => false);
      if (ok) return router.refresh();
      setLocal((m) => { if (m[card.id]?.at !== at) return m; const rest = { ...m }; delete rest[card.id]; return rest; });
      setNote({ text: `No se pudo mover a ${card.name}. Revisa tu conexión y trata otra vez.`, bad: true });
    });
  }

  useEffect(() => {
    if (!note || note.bad) return;
    const t = window.setTimeout(() => setNote(null), 6000);
    return () => window.clearTimeout(t);
  }, [note]);

  const columnAt = (x: number, y: number) => (document.elementFromPoint(x, y)?.closest('[data-stage-col]') as HTMLElement | null)?.dataset.stageCol || '';
  function place(d: Drag) {
    if (ghost.current) ghost.current.style.transform = `translate(${d.x - d.dx}px,${d.y - d.dy}px) rotate(2deg)`;
  }
  function lift(d: Drag) {
    d.on = true;
    moved.current = true;
    setHeld({ card: d.card, w: d.w });
    setOver(stageOf(d.card));
    if (d.touch) navigator.vibrate?.(12);
  }
  function stop() {
    if (drag.current?.timer) window.clearTimeout(drag.current.timer);
    drag.current = null;
    setHeld(null);
    setOver('');
  }

  const act = useRef({ move, lift, stop });
  act.current = { move, lift, stop };

  useEffect(() => {
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || e.pointerId !== d.id) return;
      const far = Math.hypot(e.clientX - d.x, e.clientY - d.y);
      if (!d.on) {
        if (d.touch) { if (far > 10) act.current.stop(); return; }
        if (far < 5) return;
        act.current.lift(d);
      }
      d.x = e.clientX; d.y = e.clientY;
      place(d);
      setOver(columnAt(d.x, d.y));
    };
    const onUp = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || e.pointerId !== d.id) return;
      const to = d.on && e.type === 'pointerup' ? columnAt(e.clientX, e.clientY) : '';
      act.current.stop();
      if (to) act.current.move(d.card, to);
      // El navegador manda un "click" justo después de soltar: no debe abrir la ficha.
      window.setTimeout(() => { moved.current = false; }, 60);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && drag.current) act.current.stop(); };
    const onTouch = (e: TouchEvent) => { if (drag.current?.on) e.preventDefault(); };
    const onMenu = (e: Event) => { if (drag.current?.touch) e.preventDefault(); };
    // Cerca de la orilla, el tablero y la página se corren solos.
    const tick = () => {
      const d = drag.current, b = board.current;
      if (d?.on && b) {
        const r = b.getBoundingClientRect();
        const left = Math.max(r.left, 0), right = Math.min(r.right, innerWidth);
        if (d.x < left + 44) b.scrollLeft -= 9; else if (d.x > right - 44) b.scrollLeft += 9;
        if (d.y < 90) window.scrollBy(0, -9); else if (d.y > innerHeight - 110) window.scrollBy(0, 9);
        place(d);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKey);
    window.addEventListener('touchmove', onTouch, { passive: false });
    window.addEventListener('contextmenu', onMenu);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('touchmove', onTouch);
      window.removeEventListener('contextmenu', onMenu);
    };
  }, []);

  function down(e: RPointer<HTMLElement>, card: KCard) {
    if (e.button !== 0 || drag.current || (e.target as HTMLElement).closest('.kb-foot')) return;
    const el = e.currentTarget, r = el.getBoundingClientRect(), touch = e.pointerType !== 'mouse';
    // En touch el navegador "captura" el dedo en la tarjeta; se suelta para poder seguirlo por todo el tablero.
    if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId);
    const d: Drag = { card, el, id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, on: false, touch };
    drag.current = d;
    moved.current = false;
    if (touch) d.timer = window.setTimeout(() => { if (drag.current === d) lift(d); }, 260);
  }

  const face = (c: KCard) => (
    <>
      <b>{c.name}</b>
      <small>{c.detail}</small>
      {(Boolean(c.value) || c.badge) && <span className="kb-meta">{Boolean(c.value) && <strong>{usd(c.value!)}</strong>}{c.badge && <span className={c.tone === 'ok' ? 'zp-late ok' : 'zp-late'}>{c.badge}</span>}</span>}
    </>
  );

  return (
    <div className="kb">
      <p className="kb-tip"><span className="kb-mouse">Arrastra {what} a otra etapa. Se guarda solo.</span><span className="kb-touch">Deja el dedo puesto en {what} y arrastra a otra etapa. Se guarda solo.</span></p>
      <div className="zp-board" ref={board} data-dragging={held ? '' : undefined}>
        {stages.map(([k, name]) => {
          // Los que se acaban de mover salen primero, para que se vean al soltarlos.
          const col = cards.filter((c) => stageOf(c) === k).sort((a, b) => (local[b.id]?.at ?? 0) - (local[a.id]?.at ?? 0));
          const total = col.reduce((n, c) => n + (c.value || 0), 0);
          const no = held && k !== stageOf(held.card) && !allow(stageOf(held.card), k);
          return (
            <section key={k} data-stage={k} data-stage-col={k} data-over={held && over === k && !no ? '' : undefined} data-no={no ? '' : undefined} aria-label={name}>
              <header><b>{name}</b><em>{col.length}</em>{total > 0 && <small>{usd(total)}</small>}</header>
              {!col.length && <p>{held && !no ? 'Suelta aquí.' : empty}</p>}
              {col.slice(0, 60).map((c) => (
                <article key={c.id} className="kb-card" data-held={held?.card.id === c.id ? '' : undefined} onPointerDown={(e) => down(e, c)}>
                  <Link href={c.href} draggable={false} onClick={(e) => { if (moved.current) e.preventDefault(); }}>{face(c)}</Link>
                  <div className="kb-foot">
                    {stages.some(([s]) => s !== k && allow(k, s)) && (
                      <select className="kb-move" value="" aria-label={`Mover a ${c.name} a otra etapa`} onChange={(e) => move(c, e.target.value)}>
                        <option value="" disabled>Mover…</option>
                        {stages.filter(([s]) => s !== k && allow(k, s)).map(([s, n]) => <option key={s} value={s}>{n}</option>)}
                      </select>
                    )}
                    {c.links?.map((l) => <a key={l.label} className="kb-act" href={l.href} aria-label={`${l.label}: ${c.name}`} {...(l.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{l.label}</a>)}
                  </div>
                </article>
              ))}
              {col.length > 60 && <p>Y {col.length - 60} más en la lista.</p>}
            </section>
          );
        })}
      </div>
      {held && <div ref={(el) => { ghost.current = el; if (el && drag.current) place(drag.current); }} className="kb-ghost" style={{ width: held.w }} aria-hidden="true">{face(held.card)}</div>}
      <div className="kb-live" role="status">
        {note && <div className="kb-note" data-bad={note.bad || undefined}><span>{note.text}</span>{note.undo ? <button type="button" onClick={() => move(note.undo!.card, note.undo!.to, true)}>Deshacer</button> : <button type="button" onClick={() => setNote(null)}>Cerrar</button>}</div>}
      </div>
      {asking && (
        <dialog ref={dialog} className="kb-dialog" aria-label={asking.title} onClose={() => setAsking(null)}>
          <b>{asking.title}</b>
          <p>{asking.text}</p>
          <div className="kb-row"><button type="button" onClick={() => dialog.current?.close()}>Cancelar</button><button type="button" className="main" onClick={() => { const a = asking; dialog.current?.close(); move(a.card, a.to, false, true); }}>{asking.ok}</button></div>
        </dialog>
      )}
    </div>
  );
}
