'use client';
import {useState} from 'react';
import {selectedLeads,exportRows,type Lead} from '@/lib/connect-inbox';
import css from './panel.module.css';

export default function Inbox({rows}:{rows:Lead[]}){
 const [card,setCard]=useState(''),[search,setSearch]=useState('');
 const matches=selectedLeads(rows,card,search);
 const cards=Array.from(new Map(rows.map(r=>[r.card_id,r.card])));
 function download(){
   const href=URL.createObjectURL(new Blob([exportRows(matches)],{type:'text/csv;charset=utf-8'}));
   const a=document.createElement('a');
   a.download='Pichea-contactos.csv';a.href=href;a.click();
   setTimeout(()=>URL.revokeObjectURL(href),30000);
 }
 return <div className="form">
   <label className="field">Buscar contacto<input type="search" placeholder="Nombre, teléfono o email" value={search} onChange={e=>setSearch(e.target.value)}/></label>
   <label className="field">Tarjeta<select value={card} onChange={e=>setCard(e.target.value)}><option value="">Todas las tarjetas</option>{cards.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
   <span role="status">{matches.length} de {rows.length} contactos</span>
   <button type="button" className={css.btn} onClick={download} disabled={!matches.length}>Descargar resultados en CSV</button>
   {!matches.length&&<button type="button" className={css.btn} onClick={()=>{setCard('');setSearch('')}}>Quitar filtros</button>}
   {matches.map(x=><article className="panel" key={x.id} style={{overflowWrap:'anywhere'}}>
    <strong>{x.name}</strong><p>{x.card} · {new Date(x.created_at).toLocaleString('es-PR',{timeZone:'America/Puerto_Rico'})}</p>
    <p>{x.note}</p>
    <div>{x.phone&&<a className={css.btn} href={'tel:'+x.phone.replace(/[^+0-9]/g,'')}>{x.phone}</a>} {x.email&&<a className={css.btn} href={'mailto:'+x.email.replace(/[?#\r\n]/g,'')}>{x.email}</a>}</div>
   </article>)}
 </div>
}
