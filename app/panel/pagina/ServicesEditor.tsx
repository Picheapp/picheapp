'use client';

import { useState } from 'react';

type Details = Partial<Record<'group'|'photo'|'sale'|'spice'|'link'|'cta', string>>;
type Row = Details & { name: string; price: string; duration: string; description: string };

/** Editor de servicios y precios (menú de precios estilo Listeo). Manda todo como JSON en un campo oculto. */
export default function ServicesEditor({ initial }: { initial: (Details & { name: string; price: number | null; duration?: string; description?: string })[] }) {
  const [rows, setRows] = useState<Row[]>(
    initial.length ? initial.map((x) => ({ ...x, name: x.name, price: x.price === null ? '' : String(x.price), duration: x.duration || '', description: x.description || '' })) : [{ name: '', price: '', duration: '', description: '' }],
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
          <details>
            <summary>Foto, categoría, oferta y pedidos</summary>
            <label className="field">Categoría<input value={r.group || ''} onChange={e => set(i,'group',e.target.value)} maxLength={50} /></label>
            <label className="field">Foto (https://)<input value={r.photo || ''} onChange={e => set(i,'photo',e.target.value)} type="url" pattern="https://.+" maxLength={500} /></label>
            <label className="field">Oferta en $<input value={r.sale || ''} onChange={e => set(i,'sale',e.target.value)} type="number" min="0" step="0.01" max={r.price ? Number(r.price)-0.01 : undefined} /></label>
            <label className="field">Picante (0–3)<input value={r.spice || ''} onChange={e => set(i,'spice',e.target.value)} type="number" min="0" max="3" /></label>
            <label className="field">Enlace de pedido o reserva (https://)<input value={r.link || ''} onChange={e => set(i,'link',e.target.value)} type="url" pattern="https://.+" maxLength={500} /></label>
            <label className="field">Texto del botón<input value={r.cta || ''} onChange={e => set(i,'cta',e.target.value)} maxLength={50} /></label>
          </details>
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
      <button type="button" className="btn-s" disabled={rows.length >= 40} onClick={() => setRows((x) => [...x, { name: '', price: '', duration: '', description: '' }])}>
        + Añadir servicio
      </button>
    </div>
  );
}
