'use client';
import {useState} from 'react';
import {matches} from './matches';

export default function PlacePicker({name,town}:{name:string;town:string}) {
  const [items,setItems] = useState<Awaited<ReturnType<typeof matches>>>([]);
  const [message,setMessage] = useState('');
  const [loading,setLoading] = useState(false);
  const [selected,setSelected] = useState('');
  async function find() {
    setLoading(true); setSelected(''); setItems([]); setMessage('');
    try {
      const results = await matches(name,town);
      setItems(results);
      if (!results.length) setMessage('Sin coincidencias. Puedes continuar sin conectar Google.');
    } catch { setMessage('Google no está disponible. Puedes continuar.'); }
    finally { setLoading(false); }
  }
  return <div className="panel">
    <strong>Reseñas de Google Maps</strong>
    <span className="sub">Escribe el nombre y el pueblo para vincular tu ficha.</span>
    <input type="hidden" name="google_place_id" value={selected}/>
    <button className="btn-s ghost" type="button" disabled={loading||name.trim().length<3||!town.trim()} onClick={find}>{loading?'Buscando…':'Buscar en Google Maps'}</button>
    <span role="status">{message}</span>
    {items.map(item=><div key={item.id}>
      <b>{item.title}</b><div className="sub">{item.address}</div>
      {item.listing ? <a href={'/reclamar/'+item.listing}>Ya está en Pichea · Reclamar gratis</a> :
        <button type="button" className="btn-s" aria-pressed={selected===item.id} onClick={()=>setSelected(selected===item.id?'':item.id)}>{selected===item.id?'Vinculada · Quitar':'Vincular esta ficha'}</button>}
    </div>)}
    {!!items.length && <small>Google Maps</small>}
  </div>;
}
