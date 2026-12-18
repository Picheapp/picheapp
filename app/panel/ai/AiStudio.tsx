'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { applyAiChanges, saveListingPhotos } from '@/app/actions/aiEdit';

type Change = { key: string; label: string; before: string; after: string; value: unknown };

const IDEAS = [
  'Arregla la ortografía y las mayúsculas de mi página',
  'Organiza mejor la descripción con lo que ya dice',
  'Cambia el horario: lunes a viernes de 9am a 6pm, sábado de 10 a 2, domingo cerrado',
  'Mi WhatsApp nuevo es 787-555-0000',
];

export default function AiStudio({
  listings,
  current,
  start,
}: {
  listings: { id: string; name: string }[];
  current: { id: string; name: string; photos: string[] };
  start?: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<'pagina' | 'fotos'>('pagina');
  const [input, setInput] = useState(start || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [changes, setChanges] = useState<Change[] | null>(null);
  const [pick, setPick] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<string[]>(current.photos);
  const [removed, setRemoved] = useState<string[]>([]);
  const dirty = photos.join('|') !== current.photos.join('|');

  async function ask(task: 'cambio' | 'fotos') {
    setBusy(true);
    setErr('');
    setOk('');
    setNote('');
    if (task === 'cambio') setChanges(null);
    try {
      const r = await fetch('/api/ai/negocio', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ listing_id: current.id, task, input }) });
      const j = (await r.json()) as { changes?: Change[]; note?: string; photos?: string[]; removed?: string[]; error?: string };
      if (j.error) setErr(j.error);
      else if (task === 'fotos' && j.photos) {
        setPhotos(j.photos);
        setRemoved(j.removed || []);
        setNote(j.note || '');
      } else {
        setChanges(j.changes || []);
        setPick(Object.fromEntries((j.changes || []).map((c) => [c.key, true])));
        setNote(j.note || '');
      }
    } catch {
      setErr('No hay conexión. Intenta otra vez.');
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    if (!changes) return;
    setBusy(true);
    setErr('');
    const r = await applyAiChanges(current.id, Object.fromEntries(changes.filter((c) => pick[c.key]).map((c) => [c.key, c.value])));
    setBusy(false);
    if (!r.ok) return setErr(r.error || 'No se pudo guardar.');
    setChanges(null);
    setInput('');
    setOk('Listo, tu página ya tiene los cambios.');
    router.refresh();
  }

  async function savePhotos() {
    setBusy(true);
    setErr('');
    const r = await saveListingPhotos(current.id, photos);
    setBusy(false);
    if (!r.ok) return setErr(r.error || 'No se pudo guardar.');
    setRemoved([]);
    setNote('');
    setOk('Listo, guardé el orden de tus fotos.');
    router.refresh();
  }

  const move = (i: number, d: number) =>
    setPhotos((p) => {
      const j = i + d;
      if (j < 0 || j >= p.length) return p;
      const n = [...p];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  const cover = (i: number) => setPhotos((p) => [p[i], ...p.filter((_, k) => k !== i)]);
  const drop = (i: number) => {
    setRemoved((r) => [...r, photos[i]]);
    setPhotos((p) => p.filter((_, k) => k !== i));
  };
  const undoDrop = (u: string) => {
    setRemoved((r) => r.filter((x) => x !== u));
    setPhotos((p) => [...p, u]);
  };

  return (
    <div className="form panel aied">
      {listings.length > 1 && (
        <div className="field">
          <label htmlFor="ai-l">Negocio</label>
          <select id="ai-l" value={current.id} onChange={(e) => router.push(`/panel/ai?id=${encodeURIComponent(e.target.value)}`)}>
            {listings.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="st-period" role="tablist" aria-label="Qué quieres hacer">
        <a href="#" role="tab" aria-selected={tab === 'pagina'} className={tab === 'pagina' ? 'on' : ''} onClick={(e) => { e.preventDefault(); setTab('pagina'); setErr(''); setOk(''); }}>
          Cambiar mi página
        </a>
        <a href="#" role="tab" aria-selected={tab === 'fotos'} className={tab === 'fotos' ? 'on' : ''} onClick={(e) => { e.preventDefault(); setTab('fotos'); setErr(''); setOk(''); }}>
          Mis fotos ({photos.length})
        </a>
      </div>

      {tab === 'pagina' && (
        <>
          <div className="field">
            <label htmlFor="ai-in">¿Qué quieres cambiar en {current.name}?</label>
            <textarea id="ai-in" rows={3} maxLength={1500} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ej: pon que aceptamos ATH Móvil y que tenemos estacionamiento" />
          </div>
          <div className="aied-ideas">
            {IDEAS.map((x) => (
              <button key={x} type="button" className="aied-chip" onClick={() => setInput(x)}>
                {x}
              </button>
            ))}
          </div>
          <button className="cta" type="button" onClick={() => ask('cambio')} disabled={busy || input.trim().length < 3} style={{ height: 48, fontSize: 15 }}>
            {busy ? 'Revisando tu página…' : '✨ Ver cambios'}
          </button>
          {changes && (
            <div className="aied-diff">
              {note && <p className="st-note">{note}</p>}
              {changes.length === 0 ? (
                <p className="st-note">Pichea AI no encontró nada que cambiar con eso.</p>
              ) : (
                <>
                  {changes.map((c) => (
                    <label key={c.key} className="aied-row">
                      <input type="checkbox" checked={!!pick[c.key]} onChange={(e) => setPick((p) => ({ ...p, [c.key]: e.target.checked }))} />
                      <span>
                        <b>{c.label}</b>
                        <span className="aied-old">{c.before}</span>
                        <span className="aied-new">{c.after}</span>
                      </span>
                    </label>
                  ))}
                  <button className="cta" type="button" onClick={apply} disabled={busy || !changes.some((c) => pick[c.key])} style={{ height: 48, fontSize: 15 }}>
                    Guardar en mi página
                  </button>
                </>
              )}
            </div>
          )}
        </>
      )}

      {tab === 'fotos' && (
        <>
          {photos.length === 0 ? (
            <p className="st-note">Todavía no tienes fotos. Súbelas en Editar negocio.</p>
          ) : (
            <div className="aied-grid">
              {photos.map((u, i) => (
                <figure key={u} className={i === 0 ? 'cover' : ''}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u} alt={i === 0 ? 'Portada' : `Foto ${i + 1}`} loading="lazy" />
                  {i === 0 && <span className="aied-tag">Portada</span>}
                  <figcaption>
                    <button type="button" aria-label="Mover antes" onClick={() => move(i, -1)} disabled={i === 0}>
                      ←
                    </button>
                    {i > 0 && (
                      <button type="button" onClick={() => cover(i)}>
                        Portada
                      </button>
                    )}
                    <button type="button" aria-label="Mover después" onClick={() => move(i, 1)} disabled={i === photos.length - 1}>
                      →
                    </button>
                    <button type="button" aria-label="Quitar foto" onClick={() => drop(i)} disabled={photos.length === 1}>
                      ✕
                    </button>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
          {removed.length > 0 && (
            <div className="aied-removed">
              <span>Se quitan al guardar:</span>
              {removed.map((u) => (
                <button key={u} type="button" onClick={() => undoDrop(u)} title="Devolver">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u} alt="Foto que se quita" />
                  <small>Devolver</small>
                </button>
              ))}
            </div>
          )}
          {note && <p className="st-note">✨ {note}</p>}
          <div className="row gap-8">
            <button className="btn-s ghost" type="button" onClick={() => ask('fotos')} disabled={busy || photos.length + removed.length < 2}>
              {busy ? 'Mirando tus fotos…' : '✨ Que Pichea AI las ordene'}
            </button>
            <button className="cta" type="button" onClick={savePhotos} disabled={busy || (!dirty && removed.length === 0)} style={{ height: 44, fontSize: 15 }}>
              Guardar fotos
            </button>
          </div>
        </>
      )}

      {err && <div className="info aied-err">{err}</div>}
      {ok && <div className="info" style={{ background: '#E4F2E7', color: '#1E6B3E', fontWeight: 700 }}>{ok}</div>}
      <p className="st-note">Pichea AI solo cambia datos y fotos de tu página. Nada se guarda hasta que tocas Guardar.</p>
    </div>
  );
}
