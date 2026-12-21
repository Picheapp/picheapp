'use client';

import { useState, type FormEvent } from 'react';
import type { Change, Field } from '@/lib/importer/refresh-plan';
import styles from './refresh-listings.module.css';

const titles:Record<Field,string>={name:'Nombre',phone:'Teléfono',address:'Dirección',hours:'Horario',website:'Sitio web'};
type Entry={id:string;name:string;town:string;website:string|null;status:string};
const endpoint='/api/admin/importer/actualizar';
async function fetchData<T>(suffix='',body?:object):Promise<T> {
  const r=await fetch(endpoint+suffix,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
  const value=await r.json().catch(()=>null);
  if (!r.ok || !value) throw new Error(value?.error||'No se pudo completar la solicitud.');
  return value;
}
export default function RefreshListings() {
  const [term,setTerm]=useState('');
  const [choices,setChoices]=useState<Entry[]>([]);
  const [entry,setEntry]=useState<Entry|null>(null);
  const [source,setSource]=useState('');
  const [reviewedSource,setReviewedSource]=useState('');
  const [changes,setChanges]=useState<Change[]>([]);
  const [selected,setSelected]=useState<Field[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const begin=()=>{setBusy(true);setError('');setNotice('');};
  const fail=(err:unknown)=>setError(err instanceof Error?err.message:'No se pudo completar la solicitud.');
  function resetReview() {setChanges([]);setSelected([]);setReviewedSource('');}
  async function search(e:FormEvent) {
    e.preventDefault();begin();resetReview();setEntry(null);setChoices([]);
    try {
      const {listings}=await fetchData<{listings:Entry[]}>(`?q=${encodeURIComponent(term)}`);
      setChoices(listings); if (!listings.length) setNotice('No encontramos fichas con ese nombre.');
    } catch(err){fail(err);} finally {setBusy(false);}
  }
  async function preview(e:FormEvent) {
    e.preventDefault();if (!entry)return; begin();resetReview();
    try {
      const r=await fetchData<{changes:Change[];source:string}>('',{id:entry.id,action:'preview',source});
      setReviewedSource(r.source);setChanges(r.changes);
      if (!r.changes.length)setNotice('No hay cambios verificables. Revisa que la página muestre el municipio y coincida con un teléfono o dirección de esta ficha.');
    } catch(err){fail(err);} finally {setBusy(false);}
  }
  async function apply() {
    if(!entry||!selected.length||busy)return; begin();
    try {
      const r=await fetchData<{updated:Field[]}>('',{id:entry.id,action:'apply',source,reviewedSource,confirm:true,selected:changes.filter(c=>selected.includes(c.field))});
      resetReview();setNotice(`Se actualizaron estos campos: ${r.updated.map(f=>titles[f]).join(', ')}. El estado de la ficha no cambió.`);
    } catch(err){resetReview();fail(err);} finally {setBusy(false);}
  }
  return <section aria-labelledby="refresh-title" className={styles.panel}>
    <h2 id="refresh-title">Actualizar fichas existentes</h2>
    <p className={styles.note}>Compara una ficha con la fuente oficial. Nada cambia hasta que selecciones los campos y confirmes. Si actualizas una dirección, confirma el punto del mapa en el editor del negocio.</p>
    <form onSubmit={search}>
      <label htmlFor="refresh-lookup">Nombre del negocio</label>
      <input id="refresh-lookup" value={term} onChange={e=>setTerm(e.target.value)} required minLength={2} maxLength={100} disabled={busy}/>
      <button type="submit" disabled={busy}>Buscar fichas</button>
    </form>
    {!!choices.length && <div className={styles.queueGrid}>{choices.map(x=><button key={x.id} type="button" aria-pressed={entry?.id===x.id} disabled={busy} onClick={()=>{setEntry(x);setSource(x.website||'');resetReview();setError('');setNotice('');}}>{x.name} · {x.town}</button>)}</div>}
    {entry && <form onSubmit={preview}>
      <h3>{entry.name} · {entry.town}</h3>
      <label htmlFor="refresh-site">Página oficial con los datos del negocio</label>
      <input id="refresh-site" value={source} onChange={e=>{resetReview();setSource(e.target.value);}} placeholder="https://negocio.com/contacto" maxLength={700} disabled={busy}/>
      <button type="submit" disabled={busy}>Comparar con mi ficha</button>
    </form>}
    {reviewedSource && /^https:\/\//.test(reviewedSource) && <p><a href={reviewedSource} target="_blank" rel="noopener noreferrer">Ver la fuente oficial consultada</a></p>}
    {!!changes.length && <fieldset disabled={busy}>
      <legend>Elige solo los cambios que quieres guardar</legend>
      {changes.map(change=><label key={change.field} className={styles.candidate}>
        <input type="checkbox" checked={selected.includes(change.field)} onChange={e=>setSelected(x=>e.target.checked?[...x,change.field]:x.filter(f=>f!==change.field))}/>
        <strong>{titles[change.field]}</strong>
        <span>Actual: {change.before || 'Sin dato'}</span>
        <span className={styles.proposal}>En el sitio oficial: {change.after}</span>
      </label>)}
      <button type="button" disabled={!selected.length||busy} onClick={apply}>Confirmar y guardar {selected.length||''}</button>
    </fieldset>}
    {busy && <p role="status">Consultando…</p>}
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
