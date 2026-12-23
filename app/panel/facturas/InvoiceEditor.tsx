'use client';

import { useState } from 'react';

type Row = { name: string; qty: string; price: string };
const fmt = (n: number) => `$${n.toFixed(2)}`;

/** Creador de facturas: líneas, IVU y total en vivo. */
export default function InvoiceEditor({ services, initial, initialTax }: { services: { name: string; price: number | null }[]; initial?: { name: string; qty: number; price: number }[]; initialTax?: number }) {
  const [rows, setRows] = useState<Row[]>(initial?.length ? initial.map((x) => ({ name: x.name, qty: String(x.qty), price: String(x.price) })) : [{ name: '', qty: '1', price: '' }]);
  const [tax, setTax] = useState(initialTax == null ? '11.5' : String(initialTax));
  const set = (i: number, k: keyof Row, v: string) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const sub = rows.reduce((n, r) => n + (Number(r.qty) || 0) * (Number(r.price) || 0), 0);
  const t = (sub * (Number(tax) || 0)) / 100;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <input type="hidden" name="items" value={JSON.stringify(rows)} />
      {services.length > 0 && (
        <div className="hscroll" style={{ gap: 8 }}>
          {services.map((sv) => (
            <button
              key={sv.name}
              type="button"
              className="pill-btn"
              onClick={() => setRows((r) => [...r.filter((x) => x.name || x.price), { name: sv.name, qty: '1', price: sv.price === null ? '' : String(sv.price) }])}
            >
              + {sv.name}
            </button>
          ))}
        </div>
      )}
      {rows.map((r, i) => (
        <div key={i} className="row gap-8" style={{ alignItems: 'flex-end' }}>
          <div className="field" style={{ flex: 3 }}>
            <label>Descripción</label>
            <input value={r.name} onChange={(e) => set(i, 'name', e.target.value)} placeholder="Servicio o producto" maxLength={140} />
          </div>
          <div className="field" style={{ width: 64 }}>
            <label>Cant.</label>
            <input value={r.qty} onChange={(e) => set(i, 'qty', e.target.value)} inputMode="decimal" />
          </div>
          <div className="field" style={{ width: 90 }}>
            <label>Precio</label>
            <input value={r.price} onChange={(e) => set(i, 'price', e.target.value)} inputMode="decimal" placeholder="0.00" />
          </div>
          <button type="button" className="btn-s red" onClick={() => setRows((x) => (x.length > 1 ? x.filter((_, j) => j !== i) : x))} aria-label="Quitar línea">
            ×
          </button>
        </div>
      ))}
      <button type="button" className="btn-s" onClick={() => setRows((x) => [...x, { name: '', qty: '1', price: '' }])}>
        + Añadir línea
      </button>
      <div className="row gap-8" style={{ alignItems: 'flex-end' }}>
        <div className="field" style={{ width: 110 }}>
          <label htmlFor="tax_pct">IVU %</label>
          <input id="tax_pct" name="tax_pct" value={tax} onChange={(e) => setTax(e.target.value)} inputMode="decimal" />
        </div>
        <div style={{ flex: 1, textAlign: 'right', lineHeight: 1.6 }}>
          <div className="sub">Subtotal {fmt(sub)}</div>
          <div className="sub">IVU {fmt(t)}</div>
          <b style={{ fontSize: 20 }}>Total {fmt(sub + t)}</b>
        </div>
      </div>
    </div>
  );
}
