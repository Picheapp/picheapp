'use client';

import { useState } from 'react';

type Row = { name: string; price: string; duration: string; description: string };

/** Editor de servicios y precios (menú de precios estilo Listeo). Manda todo como JSON en un campo oculto. */
export default function ServicesEditor({ initial }: { initial: { name: string; price: number | null; duration?: string; description?: string }[] }) {
  const [rows, setRows] = useState<Row[]>(
    initial.length ? initial.map((x) => ({ name: x.name, price: x.price === null ? '' : String(x.price), duration: x.duration || '', description: x.description || '' })) : [{ name: '', price: '', duration: '', description: '' }],
  );
  const set = (i: number, k: keyof Row, v: string) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const move = (i: number, d: number) =>
    setRows((r) => {
      const n = [...r];
      const j = i + d;
      if (j < 0 || j >= n.length) return r;
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <input type="hidden" name="services" value={JSON.stringify(rows)} />
      {rows.map((r, i) => (
        <div key={i} className="panel" style={{ gap: 8 }}>
          <div className="row gap-8">
            <div className="field" style={{ flex: 2 }}>
              <label>Servicio</label>
              <input value={r.name} onChange={(e) => set(i, 'name', e.target.value)} placeholder="Recorte + barba" maxLength={80} />
            </div>
            <div className="field" style={{ width: 90 }}>
              <label>Precio $</label>
              <input value={r.price} onChange={(e) => set(i, 'price', e.target.value)} inputMode="decimal" placeholder="25" />
            </div>
            <div className="field" style={{ width: 90 }}>
              <label>Duración</label>
              <input value={r.duration} onChange={(e) => set(i, 'duration', e.target.value)} placeholder="45 min" maxLength={30} />
            </div>
          </div>
          <div className="field">
            <input value={r.description} onChange={(e) => set(i, 'description', e.target.value)} placeholder="Descripción corta (opcional)" maxLength={300} />
          </div>
          <div className="row gap-8">
            <button type="button" className="btn-s ghost" onClick={() => move(i, -1)} aria-label="Subir">
              ↑
            </button>
            <button type="button" className="btn-s ghost" onClick={() => move(i, 1)} aria-label="Bajar">
              ↓
            </button>
            <button type="button" className="btn-s red" onClick={() => setRows((x) => x.filter((_, j) => j !== i))}>
              Quitar
            </button>
          </div>
        </div>
      ))}
      <button type="button" className="btn-s" onClick={() => setRows((x) => [...x, { name: '', price: '', duration: '', description: '' }])}>
        + Añadir servicio
      </button>
    </div>
  );
}
