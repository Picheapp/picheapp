'use client';

import {useState} from 'react';

export default function CampaignBudget({perDay}:{perDay:number}) {
  const [days,setDays] = useState('7');
  const [placement,setPlacement] = useState('home');
  const count = Number(days);
  const valid = Number.isInteger(count) && count >= 1 && count <= 60;
  return <>
    <fieldset style={{border:0,padding:0,margin:0}}>
      <legend>Dónde sale</legend>
      {([['home','Banner en el inicio'],['search','Primero en búsquedas']]).map(([key,label]) =>
        <label key={key} className="row gap-8" style={{padding:12,marginTop:6,borderRadius:12,border:placement===key?'2px solid #db1938':'2px solid #e2e6ed'}}>
          <input type="radio" name="placement" value={key} checked={placement===key} onChange={()=>setPlacement(key)}/>{label}
        </label>)}
    </fieldset>
    <label className="field">Días de campaña
      <input name="days" type="number" required min={1} max={60} value={days} onChange={e=>setDays(e.target.value)}/>
    </label>
    <output className="info" aria-live="polite">{valid ? count+' días × $'+perDay.toFixed(2)+' · Total $'+(Math.round(count*perDay*100)/100).toFixed(2) : 'Elige entre 1 y 60 días.'}</output>
  </>;
}
