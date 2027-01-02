'use client';
import { useEffect, useState } from 'react';

type Ficha = { id: string; name: string; town: string; address: string; phone: string | null; foto: boolean };
type Par = { tipo: 'segura' | 'posible'; conservar: Ficha; repetida: Ficha };
const PAGE = 100;

const Lado = ({ titulo, l }: { titulo: string; l: Ficha }) => (
  <div>
    <b>{titulo}: </b><a href={`/negocio/${encodeURIComponent(l.id)}`} target="_blank" rel="noopener">{l.name}</a>
    <div className="sub">{l.address || l.town} · {l.phone || 'sin teléfono'} · {l.foto ? 'con foto' : 'sin foto'}</div>
  </div>
);

export default function Duplicados() {
  const [pares, setPares] = useState<Par[] | null>(null);
  const [total, setTotal] = useState(0);
  const [tipo, setTipo] = useState<Par['tipo']>('segura');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('Comparando fichas…');
  const [undo, setUndo] = useState<string[]>([]);

  const load = async () => {
    const r = await fetch('/api/admin/duplicados', { cache: 'no-store' });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error);
    setPares(j.pares); setTotal(j.total);
  };
  useEffect(() => { load().then(() => setMsg('')).catch((e) => setMsg(e.message || 'No se pudo cargar.')); }, []);

  const act = async (accion: 'retirar' | 'restaurar', ids: string[]) => {
    if (!ids.length || busy) return;
    setBusy(true);
    const done: string[] = [];
    try {
      for (let i = 0; i < ids.length; i += 200) {
        setMsg(`Trabajando… ${done.length} de ${ids.length}`);
        const r = await fetch('/api/admin/duplicados', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ accion, ids: ids.slice(i, i + 200) }) });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        done.push(...j.ids);
      }
      setMsg(accion === 'retirar' ? `${done.length} fichas retiradas.` : `${done.length} fichas publicadas otra vez.`);
    } catch (e) { setMsg(`${(e as Error).message || 'No se pudo completar.'} Se cambiaron ${done.length}.`); }
    setUndo(accion === 'retirar' ? [...undo, ...done] : undo.filter((id) => !done.includes(id)));
    await load().catch(() => {});
    setBusy(false);
  };

  const lista = (pares || []).filter((p) => p.tipo === tipo);
  const n = (t: Par['tipo']) => (pares || []).filter((p) => p.tipo === t).length;
  const pages = Math.max(1, Math.ceil(lista.length / PAGE));
  const at = Math.min(page, pages);
  return (
    <section className="section">
      <div className="panel">
        {pares && <p>Se compararon {total} fichas publicadas.</p>}
        <div className="row gap-8" style={{ flexWrap: 'wrap' }}>
          <button type="button" className={`btn-s${tipo === 'segura' ? '' : ' ghost'}`} aria-pressed={tipo === 'segura'} onClick={() => { setTipo('segura'); setPage(1); }}>Repetidas seguras ({n('segura')})</button>
          <button type="button" className={`btn-s${tipo === 'posible' ? '' : ' ghost'}`} aria-pressed={tipo === 'posible'} onClick={() => { setTipo('posible'); setPage(1); }}>Por comparar ({n('posible')})</button>
        </div>
        <p className="sub">{tipo === 'segura' ? 'Mismo nombre y pueblo, con el mismo teléfono o la misma dirección.' : 'Nombre parecido con el mismo teléfono, o mismo nombre y pueblo sin otro dato para confirmarlo. Pueden ser sucursales distintas.'}</p>
        {tipo === 'segura' && lista.length > 0 && <button type="button" className="btn-s" disabled={busy} onClick={() => act('retirar', lista.map((p) => p.repetida.id))}>Retirar las {lista.length} repetidas</button>}
        {undo.length > 0 && <button type="button" className="btn-s ghost" disabled={busy} onClick={() => act('restaurar', undo)}>Deshacer ({undo.length})</button>}
        <p role="status">{msg}</p>
      </div>
      <div className="list">
        {lista.slice((at - 1) * PAGE, at * PAGE).map((p) => (
          <div key={p.repetida.id} className="drow">
            <Lado titulo="Se queda" l={p.conservar} />
            <Lado titulo="Repetida" l={p.repetida} />
            <button type="button" className="btn-s ghost" disabled={busy} aria-label={`Retirar ${p.repetida.name}`} onClick={() => act('retirar', [p.repetida.id])}>Retirar repetida</button>
          </div>
        ))}
      </div>
      {pares && !lista.length && <p>No hay fichas en este grupo.</p>}
      {pages > 1 && <nav className="pager" aria-label="Páginas">
        {at > 1 ? <button type="button" className="pill-btn" onClick={() => setPage(at - 1)}>← Anterior</button> : <span />}
        <span className="sub">{at} / {pages}</span>
        {at < pages ? <button type="button" className="pill-btn" onClick={() => setPage(at + 1)}>Siguiente →</button> : <span />}
      </nav>}
    </section>
  );
}
