'use client';

import { useState } from 'react';

const TASKS = [
  { key: 'post', label: 'Post para redes', ph: 'Ej: tenemos mofongo de camarones nuevo este fin de semana' },
  { key: 'oferta', label: 'Oferta o cupón', ph: 'Ej: 15 % en cortes de martes a jueves, hasta el 31 de enero' },
  { key: 'respuesta', label: 'Responder reseña', ph: 'Pega aquí la reseña de Google o de Pichea' },
  { key: 'descripcion', label: 'Descripción', ph: 'Ej: abrimos en 2019, tenemos estacionamiento y aceptamos ATH Móvil' },
];

export default function AiStudio({ listings, start }: { listings: { id: string; name: string }[]; start?: { task?: string; input?: string } }) {
  const [task, setTask] = useState(start?.task && TASKS.some((t) => t.key === start.task) ? start.task : 'post');
  const [id, setId] = useState(listings[0]?.id || '');
  const [input, setInput] = useState(start?.input || '');
  const [out, setOut] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const t = TASKS.find((x) => x.key === task)!;

  async function go() {
    setBusy(true);
    setErr('');
    setOut('');
    setCopied(false);
    try {
      const r = await fetch('/api/ai/negocio', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ listing_id: id, task, input }) });
      const j = (await r.json()) as { text?: string; error?: string };
      if (j.text) setOut(j.text);
      else setErr(j.error || 'No se pudo crear el texto.');
    } catch {
      setErr('No hay conexión. Intenta otra vez.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="form panel">
      <div className="st-period" role="tablist" aria-label="Qué quieres crear" style={{ flexWrap: 'wrap' }}>
        {TASKS.map((x) => (
          <a key={x.key} href="#" role="tab" aria-selected={task === x.key} className={task === x.key ? 'on' : ''} onClick={(e) => { e.preventDefault(); setTask(x.key); setOut(''); }}>
            {x.label}
          </a>
        ))}
      </div>
      {listings.length > 1 && (
        <div className="field">
          <label htmlFor="ai-l">Negocio</label>
          <select id="ai-l" value={id} onChange={(e) => setId(e.target.value)}>
            {listings.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="field">
        <label htmlFor="ai-in">{task === 'respuesta' ? 'Reseña' : 'Detalles (opcional)'}</label>
        <textarea id="ai-in" rows={4} maxLength={1500} value={input} onChange={(e) => setInput(e.target.value)} placeholder={t.ph} />
      </div>
      <button className="cta grad" type="button" onClick={go} disabled={busy || !id} style={{ height: 48, fontSize: 15 }}>
        {busy ? 'Escribiendo…' : `✨ Crear ${t.label.toLowerCase()}`}
      </button>
      {err && <div className="info" style={{ background: '#FDE2E4', color: '#9B1C1C', fontWeight: 600 }}>{err}</div>}
      {out && (
        <div className="info" style={{ whiteSpace: 'pre-wrap' }}>
          {out}
          <div className="row gap-8" style={{ marginTop: 10 }}>
            <button className="btn-s" type="button" onClick={() => navigator.clipboard?.writeText(out).then(() => setCopied(true)).catch(() => {})}>
              {copied ? 'Copiado' : 'Copiar'}
            </button>
            <button className="btn-s ghost" type="button" onClick={go} disabled={busy}>
              Otra versión
            </button>
          </div>
        </div>
      )}
      <p className="st-note">Pichea AI escribe un borrador. Revísalo antes de publicarlo; tú decides qué sale.</p>
    </div>
  );
}
