"use client";
import {useState} from 'react';
import styles from './importer.module.css';

type Comparison = {existing:{id:string;name:string;address?:string|null;town?:string|null;phone?:string|null};canReturnToReview:boolean};
export default function DuplicateReview({id,address,phone,disabled,onChanged}:{id:string;address?:string|null;phone?:string|null;disabled?:boolean;onChanged:()=>void}) {
  const [comparison,setComparison]=useState<Comparison>();
  const [busy,setBusy]=useState(false);
  const [confirmed,setConfirmed]=useState(false);
  const [error,setError]=useState('');
  async function check(resolve=false) {
    setBusy(true);setError('');
    try {
      const res=await fetch('/api/admin/importer/duplicado',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,confirmar_sucursal:resolve})});
      const result=await res.json();
      if(!res.ok) throw new Error(result.error || 'No se pudo comparar esta ficha.');
      if(resolve) onChanged();
      else setComparison(result as Comparison);
    }catch(e){setError(e instanceof Error ? e.message : 'No se pudo comparar esta ficha.');}
    finally{setBusy(false);}
  }
  return <div className={styles.compare}>
    <div className={styles.actions}><button type="button" onClick={()=>comparison?setComparison(undefined):void check()} aria-expanded={!!comparison} disabled={busy||disabled}>{busy?'Revisando…':comparison?'Ocultar comparación':'Comparar con la ficha existente'}</button></div>
    {error&&<p role="alert" className={styles.error}>{error}</p>}
    {comparison&&<>
      <div className={styles.compareGrid}>
        <div><strong>Resultado de la búsqueda</strong><p>{address||'Sin dirección confirmada'}</p><p>{phone||'Sin teléfono'}</p></div>
        <div><strong>Ya en Pichea: {comparison.existing.name}</strong><p>{comparison.existing.address||comparison.existing.town||'Sin dirección confirmada'}</p><p>{comparison.existing.phone||'Sin teléfono'}</p></div>
      </div>
      <a href={'/panel/editar/'+encodeURIComponent(comparison.existing.id)} target="_blank" rel="noreferrer">Editar la ficha que ya existe ↗</a>
      {comparison.canReturnToReview?<><label className={styles.selectBox}><input type="checkbox" checked={confirmed} disabled={disabled||busy} onChange={e=>setConfirmed(e.target.checked)} /> Confirmo que son sucursales distintas.</label>
      <div className={styles.actions}><button type="button" onClick={()=>void check(true)} disabled={!confirmed||busy||disabled}>Volver a revisión sin publicar</button></div></>:<p className={styles.note}>Se necesita una dirección y otra señal distinta para importar como otra sucursal.</p>}
    </>}
  </div>;
}
