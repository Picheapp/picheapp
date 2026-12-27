'use client';

import Link from 'next/link';
import { Fragment, useEffect, useRef, useState } from 'react';

type M = { role: 'user' | 'assistant'; content: string };

const IDEAS = ['¿Dónde como mofongo en Arecibo?', 'Playas buenas para nenes en Fajardo', 'Algo para hacer este fin de semana', 'Necesito un barbero en Bayamón'];

/** Convierte /negocio/x y /eventos/x del texto en enlaces. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/(\/(?:negocio|eventos|buscar|tareas\/nueva|clasificados)(?:\/[A-Za-z0-9_-]+)?)/g);
  return (
    <>
      {parts.map((p, i) =>
        /^\/(negocio|eventos|buscar|tareas|clasificados)/.test(p) ? (
          <Link key={i} href={p} style={{ color: 'var(--red)', fontWeight: 700 }}>
            Ver
          </Link>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}

export default function Chat({ initial }: { initial?: string }) {
  const [msgs, setMsgs] = useState<M[]>([{ role: 'assistant', content: '¡Saludos! Soy Pichea AI. Pregúntame qué buscas en Puerto Rico: dónde comer, qué hacer, servicios, alquileres o eventos.' }]);
  const [txt, setTxt] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView({ behavior: 'smooth' }), [msgs]);
  const started = useRef(false);
  useEffect(() => {
    if (initial && !started.current) {
      started.current = true;
      send(initial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);

  async function send(q: string) {
    const content = q.trim();
    if (!content || busy) return;
    const next: M[] = [...msgs, { role: 'user', content }];
    setMsgs(next);
    setTxt('');
    setBusy(true);
    try {
      const r = await fetch('/api/ai/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: next.slice(1) }) });
      const j = (await r.json()) as { reply: string };
      setMsgs([...next, { role: 'assistant', content: j.reply }]);
    } catch {
      setMsgs([...next, { role: 'assistant', content: 'Hubo un problema. Intenta otra vez.' }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="section" style={{ paddingBottom: 'calc(110px + env(safe-area-inset-bottom))' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {msgs.map((m, i) => (
          <div key={i} className={`bubble${m.role === 'user' ? ' me' : ''}`} style={{ whiteSpace: 'pre-wrap', alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '88%' }}>
            {m.role === 'assistant' ? <Rich text={m.content} /> : m.content}
          </div>
        ))}
        {busy && <div className="bubble">Pensando…</div>}
        <div ref={end} />
      </div>
      {msgs.length === 1 && (
        <div className="hscroll" style={{ gap: 8 }}>
          {IDEAS.map((s) => (
            <button key={s} type="button" className="pill-btn" onClick={() => send(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          send(txt);
        }}
        style={{ display: 'flex', gap: 8 }}
      >
        <input value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Pregúntale a Pichea…" aria-label="Mensaje" maxLength={500} style={{ flex: 1 }} />
        <button className="cta" type="submit" disabled={busy} style={{ width: 'auto', padding: '0 18px', height: 46 }}>
          Enviar
        </button>
      </form>
      <p className="sub" style={{ fontSize: 11 }}>Pichea AI puede equivocarse. Confirma horarios y precios con el negocio.</p>
    </section>
  );
}
