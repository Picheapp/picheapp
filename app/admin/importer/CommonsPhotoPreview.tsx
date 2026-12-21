'use client';

import { useState, type FormEvent } from 'react';
import type { CommonsPhoto } from '@/lib/importer/commons-photo';
import styles from './importer.module.css';

export default function CommonsPhotoPreview({ business, candidateId, onAttached }: { business: string; candidateId?: string; onAttached?: () => void }) {
  const [url, setUrl] = useState('');
  const [photo, setPhoto] = useState<CommonsPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [error, setError] = useState('');
  const [matches, setMatches] = useState(false);
  const [saved, setSaved] = useState(false);
  async function preview(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setSaved(false); setPhoto(null); setError(''); setMatches(false); setUnavailable(false);
    try {
      const response = await fetch('/api/admin/importer/commons', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }),
      });
      const result = await response.json();
      if (!response.ok || !result.photo) throw new Error(result.error || 'No se pudo verificar la imagen.');
      setPhoto(result.photo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo verificar la imagen.');
    } finally { setBusy(false); }
  }
  async function attach() {
    if (!matches || !candidateId || !photo || unavailable || saved || busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/admin/importer/commons/attach', {
        method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({
          candidate_id:candidateId, confirmed_name:business, confirma_foto:true, url:photo.source, revision:photo.revision,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.foto) throw new Error(data.error || 'No se pudo guardar la foto.');
      setSaved(true);
      onAttached?.();
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar la foto.'); }
    finally { setBusy(false); }
  }
  return <details>
    <summary>Verificar foto de Wikimedia Commons</summary>
    <form onSubmit={preview} className={styles.note}>
      <label>Enlace a la página del archivo <input value={url} onChange={(e) => setUrl(e.target.value)} type="url" required disabled={busy} maxLength={700} placeholder="https://commons.wikimedia.org/wiki/File:…" /></label>
      <button type="submit" disabled={busy}>{busy ? 'Verificando…' : 'Ver foto y créditos'}</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {photo && <figure className={styles.photo}>
      {unavailable ? <p>La miniatura no cargó. No uses esta foto sin revisar el archivo original.</p> : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo.thumbnail} alt="Foto candidata, sujeta a revisión" referrerPolicy="no-referrer" onError={() => {setUnavailable(true); setMatches(false);}} />
      )}
      <figcaption>{photo.author} · <a href={photo.licenseUrl} target="_blank" rel="noreferrer">{photo.license}</a> · <a href={photo.source} target="_blank" rel="noreferrer">Archivo original</a></figcaption>
    </figure>}
    {photo && !unavailable && <label>
      <input type="checkbox" checked={matches} onChange={(e) => setMatches(e.target.checked)} /> Confirmo que la imagen muestra a {business}, en la ubicación correcta.
    </label>}
    {matches && !candidateId && <p role="status">Revisión visual lista. Esta vista previa no guarda ni publica la foto.</p>}
    {matches && candidateId && !saved && <button type="button" onClick={attach} disabled={busy}>Guardar foto en esta ficha pendiente</button>}
    {saved && <p role="status">Foto guardada en la ficha pendiente. Todavía no se publicó.</p>}
  </details>;
}
