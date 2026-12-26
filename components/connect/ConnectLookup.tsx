'use client';
import {useEffect,useId,useState} from 'react';
import {useRouter} from 'next/navigation';

type Option={id:string;label:string;detail:string};
function Search({mode,owner,onChoose,label,placeholder}:{mode:'user'|'business';owner?:string;onChoose:(item:Option)=>void;label:string;placeholder:string}){
 const id=useId(),[q,setQ]=useState(''),[open,setOpen]=useState(false),[items,setItems]=useState<Option[]>([]),[state,setState]=useState<'idle'|'loading'|'ready'|'error'>('idle');
 const [index,setIndex]=useState(-1);
 const ready=q.trim().length>=2 || !!owner;
 useEffect(()=>{
  if(!open||!ready)return;
  const request=new AbortController();
  const timer=setTimeout(async()=>{
   try{
    const res=await fetch('/api/admin/connect/buscar?'+new URLSearchParams({mode,q,owner:owner||''}),{signal:request.signal,cache:'no-store'});
    const json=await res.json();
    if(!request.signal.aborted){
     if(!res.ok||!Array.isArray(json)){setState('error');return;}
     setItems(json);setState('ready');setIndex(-1);
    }
   }catch{if(!request.signal.aborted)setState('error');}
  },200);
  return ()=>{clearTimeout(timer);request.abort();};
 },[mode,owner,q,ready,open]);
 const start=()=>{setOpen(true);setState('loading');setItems([]);setIndex(-1);};
 const pick=(item:Option)=>{setQ('');setOpen(false);onChoose(item);};
 return <div className="field" style={{position:'relative'}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false);}}>
  <label htmlFor={id}>{label}</label>
  <input id={id} inputMode="search" role="combobox" aria-autocomplete="list" aria-expanded={open}
   aria-controls={open?id+'-options':undefined} aria-activedescendant={open&&index>=0?id+'-option-'+index:undefined}
   autoComplete="off" placeholder={placeholder} maxLength={80} value={q}
   onFocus={start} onChange={e=>{setQ(e.target.value);start();}}
   onKeyDown={e=>{
    if(e.key==='Escape'){setOpen(false);return;}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!open){start();return;}
      if(items.length)setIndex(i=>e.key==='ArrowDown'?Math.min(i+1,items.length-1):Math.max(i-1,0));}
    if(e.key==='Enter'&&open){e.preventDefault();if(items[index])pick(items[index]);}
   }}/>
  {open&&<div style={{marginTop:4,border:'1px solid var(--line,#cbd5e1)',borderRadius:12,maxHeight:270,overflowY:'auto'}}>
   <div id={id+'-options'} role="listbox" aria-label={label}>
   {state==='ready'&&ready&&items.map((item,i)=><button type="button" role="option" aria-selected={i===index} tabIndex={-1} id={id+'-option-'+i} key={item.id}
     onMouseDown={e=>e.preventDefault()} onClick={()=>pick(item)} style={{display:'block',width:'100%',textAlign:'left',padding:'10px 12px',border:0,borderBottom:'1px solid var(--line,#e2e8f0)',color:'inherit',background:i===index?'var(--surface-2,#e2e8f0)':'transparent'}}>
      <strong>{item.label}</strong>{item.detail&&<small style={{display:'block',marginTop:2}}>{item.detail}</small>}
   </button>)}
   </div>
   <div aria-live="polite" className="sub" style={{padding:ready&&state==='ready'&&items.length?0:'8px 12px'}}>
   {!ready?'Escribe al menos dos caracteres.':state==='error'?'No se pudo completar la búsqueda.':state==='ready'&&!items.length?'No se encontraron resultados.':state==='loading'?'Buscando…':''}
   </div>
  </div>}
 </div>;
}

export default function ConnectLookup({view}:{view:'access'|'cards'}){
 const [owner,setOwner]=useState<Option|null>(null),router=useRouter();
 return <div className="panel form">
  <Search mode="user" label="Buscar usuario o dueño (opcional)" placeholder="Nombre o correo" onChoose={setOwner}/>
  {owner&&<div className="row gap-8" style={{flexWrap:'wrap'}}><span><strong>Filtrando por:</strong> {owner.label}</span><button type="button" className="btn-s ghost" onClick={()=>setOwner(null)}>Quitar filtro</button></div>}
  <Search key={owner?.id||'all'} mode="business" owner={owner?.id} label="Buscar negocio" placeholder={owner?'Abre para ver sus negocios':'Nombre del negocio'}
   onChoose={business=>router.push((view==='cards'?'/sistema/connect/tarjetas':'/sistema/connect')+'?listing='+encodeURIComponent(business.id)+(view==='cards'?'':'#membresia-connect'))}/>
  <p className="sub">Incluye negocios sin Connect. Buscar un usuario no cambia el dueño de ningún negocio.</p>
 </div>;
}
