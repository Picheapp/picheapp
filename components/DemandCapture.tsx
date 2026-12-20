'use client';
import { useEffect, useState } from 'react';
import { attributionFor } from '@/lib/demand-metrics';

const KEY='pichea:measure-demand-v1';
const CHANGED='pichea:demand-consent';
const FIRST='pichea:acquired-v1';
const TAB_VISITOR='pichea:demand-browser-v1';

type Payload = { kind:string; token:string; visitor:string; category?:string|null; town?:string|null; source?:string; medium?:string; campaign?:string|null };
function choice() { try { return localStorage.getItem(KEY); } catch { return null; } }
function thisVisitor() {
 // Separate pseudonym for this specific purpose; never send account IDs.
 try {
  let id=localStorage.getItem(TAB_VISITOR);
  if(!id) { id=crypto.randomUUID().replace(/-/g,''); localStorage.setItem(TAB_VISITOR,id); }
  return id;
 } catch { return null; }
}
function identifier() { try { return 'demand:'+crypto.randomUUID(); } catch { return null; } }
function onConsentChanged(listener:()=>void) {
 window.addEventListener(CHANGED,listener);
 window.addEventListener('storage',listener);
 return () => { window.removeEventListener(CHANGED,listener); window.removeEventListener('storage',listener); };
}
function send(payload:Payload) {
 if (choice() !== 'yes' || navigator.doNotTrack === '1' || (navigator as Navigator & {globalPrivacyControl?:boolean}).globalPrivacyControl) return;
 const body=JSON.stringify({...payload,consent:true});
 try { if(navigator.sendBeacon?.('/api/metricas/demanda',new Blob([body],{type:'application/json'}))) return; } catch {}
 void fetch('/api/metricas/demanda',{method:'POST',body,headers:{'Content-Type':'application/json'},keepalive:true}).catch(()=>{});
}

export function AcquisitionCapture() {
 useEffect(()=>{
  function record() {
    if (choice() !== 'yes') return;
    const campaign = attributionFor(new URLSearchParams(location.search),document.referrer,location.origin);
    // Count only the first recognized landing in the browser-tab session.
    try {
      if(sessionStorage.getItem(FIRST)) return;
      sessionStorage.setItem(FIRST,'yes');
    } catch { return; }
    const visitor=thisVisitor();
    const token=identifier();
    if(campaign && visitor && token) send({kind:'acquisition_v1',token,visitor,...campaign});
  }
  record();
  return onConsentChanged(record);
 },[]);
 return null;
}

export default function DemandCapture({category,town,hasResults,firstPage}:{category:string|null;town:string|null;hasResults:boolean;firstPage:boolean}) {
 const [enabled,setEnabled]=useState(false);
 useEffect(()=>{
  const update=()=>setEnabled(choice()==='yes');
  update();
  return onConsentChanged(update);
 },[]);
 useEffect(()=>{
  if(!enabled || !firstPage) return;
  const visitor=thisVisitor();
  const token=identifier();
  if(!visitor || !token) return;
  send({kind:hasResults?'demand_shown_v1':'demand_none_v1',token,visitor,category,town});
  if(!hasResults) return;
  let opened=false;
  const record=(event:MouseEvent)=>{
   if(opened||!event.isTrusted||(event.type==='auxclick'&&event.button!==1)) return;
   const node=event.target instanceof Element ? event.target.closest('a[href]') : null;
   if(!node?.closest('[data-demand-results]')) return;
   const href=node.getAttribute('href') ?? '';
   if(!/^\/(negocio|eventos|cartelera|ofertas|clasificados)\/[^/]+\/?(?:[?#].*)?$/.test(href)) return;
   opened=true;send({kind:'demand_open_v1',token,visitor,category,town});
  };
  document.addEventListener('click',record,true);
  document.addEventListener('auxclick',record,true);
  return ()=>{ document.removeEventListener('click',record,true); document.removeEventListener('auxclick',record,true); };
 },[enabled,category,town,hasResults,firstPage]);

 return <details className="sub demand-consent" style={{ marginBlockEnd:4 }}>
  <summary>Medición opcional de Pichea</summary>
  <p>Si ayudas, registramos si una búsqueda por categoría o pueblo tuvo resultados y si abriste uno, y el origen general de la visita. No enviamos lo que escribes, tu ubicación exacta ni tus datos de contacto para este informe.</p>
  <button type="button" className="btn-s ghost" aria-pressed={enabled} onClick={()=>{
   try { localStorage.setItem(KEY,enabled?'no':'yes'); if(enabled)localStorage.removeItem(TAB_VISITOR); window.dispatchEvent(new Event(CHANGED)); } catch {}
  }}>{enabled?'Desactivar medición opcional':'Aceptar medición opcional'}</button>
 </details>;
}
