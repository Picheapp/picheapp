'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { Change, Field } from '@/lib/importer/refresh-plan';
import { filterListingOptions, listingOptionLabel, type ListingOption } from '@/lib/importer/refresh-picker';
import styles from './refresh-listings.module.css';

const titles:Record<Field,string>={name:'Nombre',phone:'Teléfono',address:'Dirección',hours:'Horario',website:'Sitio web'};
type Entry=ListingOption & { website:string|null };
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
  const [catalog,setCatalog]=useState<'loading'|'ready'|'error'>('loading');
  const [attempt,setAttempt]=useState(0);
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
  useEffect(()=>{
    const abort=new AbortController();
    async function load() {
      const entries=new Map<string,Entry>();
      let page:number|null=0;
      try {
        while (page!==null && !abort.signal.aborted) {
          const response=await fetch(`${endpoint}?catalog=1&page=${page}`,{cache:'no-store',signal:abort.signal});
          if (!response.ok) throw new Error('No se pudo cargar el listado.');
          const payload:{listings:Entry[];nextPage:number|null}=await response.json();
          for (const listing of payload.listings) entries.set(listing.id,listing);
          if (payload.nextPage!==null && payload.nextPage!==page+1) throw new Error('Página inesperada.');
          page=payload.nextPage;
        }
        if (!abort.signal.aborted) {setChoices([...entries.values()]);setCatalog('ready');}
      } catch {
        if (!abort.signal.aborted) setCatalog('error');
      }
    }
    void load();
    return ()=>abort.abort();
  },[attempt]);
  const filtered=useMemo(()=>filterListingOptions(choices,term),[choices,term]);
  const options=entry&&!filtered.some(x=>x.id===entry.id)?[entry,...filtered]:filtered;
  function choose(id:string) {
    const listing=choices.find(x=>x.id===id)??null;
    setEntry(listing);setSource(listing?.website||'');resetReview();setError('');setNotice('');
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
    <div className={styles.picker}>
      <label htmlFor="refresh-picker">Escoge un negocio</label>
      <select id="refresh-picker" value={entry?.id??''} onChange={e=>choose(e.target.value)}
        disabled={busy||catalog!=='ready'||!options.length} aria-describedby="refresh-picker-status">
        <option value="">{catalog==='loading'?'Cargando negocios…':'Selecciona un negocio'}</option>
        {options.map(x=><option key={x.id} value={x.id}>{listingOptionLabel(x)}</option>)}
      </select>
      <label htmlFor="refresh-lookup">Filtrar por nombre o municipio (opcional)</label>
      <input id="refresh-lookup" type="search" value={term} onChange={e=>setTerm(e.target.value)}
        placeholder="Ej. panadería o Bayamón" maxLength={100} disabled={busy||catalog!=='ready'||!choices.length}/>
      <p id="refresh-picker-status" className={styles.note} role="status">
        {catalog==='loading'?'Cargando fichas…':catalog==='error'?'No se pudo cargar el listado de negocios.':
          !choices.length?'No hay fichas disponibles.':!filtered.length?'No hay negocios que coincidan con el filtro.':
            term.trim()?`${filtered.length} de ${choices.length} fichas`:`${choices.length} fichas disponibles`}
      </p>
      {catalog==='error'&&<button type="button" onClick={()=>{setCatalog('loading');setAttempt(n=>n+1);}}>Intentar de nuevo</button>}
    </div>
    {entry && <form onSubmit={preview}>
      <h3>{listingOptionLabel(entry)}</h3>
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
