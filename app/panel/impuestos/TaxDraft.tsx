'use client';
import { useEffect, useId, useState } from 'react';
import { parseCents, taxBreakdown, taxRate, type TaxMode } from '@/lib/listing-tax';

const choices: [TaxMode,string][] = [
 ['unset','Sin configurar'], ['none','Sin impuesto en este ejemplo'],
 ['add','Añadir impuesto al precio'], ['included','El precio ya incluye impuesto'],
];
const fmt=(cents:number)=>new Intl.NumberFormat('es-PR',{style:'currency',currency:'USD'}).format(cents/100);
function BuyerSummary({display}:{display:ReturnType<typeof taxBreakdown>}) {
 return <dl aria-live="polite" aria-label="Desglose de solo lectura">
   <div className="row between"><dt>Subtotal</dt><dd>{display ? fmt(display.subtotal):'—'}</dd></div>
   <div className="row between"><dt>Impuesto</dt><dd>{display ? fmt(display.tax):'—'}</dd></div>
   <div className="row between"><dt>Total de ejemplo</dt><dd><b>{display ? fmt(display.total):'—'}</b></dd></div>
 </dl>;
}
export default function TaxDraft({ scope }: { scope:string }) {
 const [mode,setMode]=useState<TaxMode>('unset'), [rate,setRate]=useState(''), [price,setPrice]=useState('100.00'), [notice,setNotice]=useState('');
 const uid=useId(), key='pichea:tax-draft:v1:'+scope;
 useEffect(()=>{
   try {
     const value=JSON.parse(localStorage.getItem(key)||'null');
     if(value && choices.some(([id])=>id===value.mode) && typeof value.rate==='string'){
       setMode(value.mode as TaxMode);setRate(taxRate(value.rate)!=null?value.rate:'');
     }
   } catch { /* No draft available. */ }
 },[key]);
 const bp=taxRate(rate), asksRate=mode==='add'||mode==='included';
 function save(){
   if(asksRate&&bp==null){setNotice('Ingresa un porcentaje válido con hasta dos decimales.');return;}
   try{
     localStorage.setItem(key,JSON.stringify({mode,rate:asksRate?rate.trim():''}));
     setNotice('Borrador guardado solo en este navegador. Ningún cobro cambió.');
   }catch{setNotice('Este navegador no pudo guardar el borrador.');}
 }
 return <div className="list">
   <section className="panel form" aria-labelledby={uid+'-settings'}>
     <h2 id={uid+'-settings'}>Configurar para la prueba</h2>
     <p>Sin tasa predeterminada. Para probar el desglose, usa la tasa que corresponda al caso.</p>
     <label htmlFor={uid+'-mode'}>Cómo mostrar el impuesto</label>
     <select id={uid+'-mode'} value={mode} onChange={e=>{setMode(e.target.value as TaxMode);setNotice('');}}>{choices.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>
     {asksRate&&<><label htmlFor={uid+'-rate'}>Tasa de prueba (%)</label>
       <input id={uid+'-rate'} type="text" inputMode="decimal" value={rate} maxLength={8} onChange={e=>{setRate(e.target.value);setNotice('');}} /></>}
     <button className="btn-s" type="button" onClick={save}>Guardar borrador en este navegador</button>
     <p role="status">{notice}</p>
   </section>
   <section className="panel form" aria-labelledby={uid+'-buyer'}>
     <h2 id={uid+'-buyer'}>Así lo vería el comprador</h2>
     <label htmlFor={uid+'-price'}>Importe para probar ($)</label>
     <input id={uid+'-price'} type="text" inputMode="decimal" value={price} maxLength={10} onChange={e=>setPrice(e.target.value)} />
     <BuyerSummary display={taxBreakdown(parseCents(price),mode,bp)} />
     <p className="sub">El comprador ve el desglose sin poder editar el impuesto. Esta prueba no modifica pedidos ni facturas.</p>
   </section>
 </div>;
}
