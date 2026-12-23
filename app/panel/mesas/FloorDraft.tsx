'use client';

import {useEffect,useRef,useState,type KeyboardEvent,type PointerEvent} from 'react';
import {FLOOR_PALETTE,FLOOR_PRESETS,FLOOR_SIZE,addPiece,addZone,canSize,changeZone,createFloor,floorSeats,floorStorageKey,movePiece,removePiece,renamePiece,resizePiece,restoreFloor,type FloorDraft as Draft,type FloorKind} from '@/lib/floor-plan';
import ui from './floor-draft.module.css';

const ARROWS={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]} as const;
const EXAMPLE=[
  {id:'m1',label:'Mesa 1',zone:'Salón',seats:4,x:2,y:2,shape:'round'},
  {id:'m2',label:'Mesa 2',zone:'Salón',seats:6,x:6,y:3,shape:'rect'},
  {id:'m3',label:'Mesa 3',zone:'Terraza',seats:4,x:4,y:4,shape:'round'},
];
const icons:Record<FloorKind,string>={round:'●',square:'■',rect:'▬',booth:'▣',bar:'━',stool:'⊙',chair:'⌞'};
type Props={accountId:string;listingId:string;seed:Parameters<typeof createFloor>[0]};
type Drag={id:string;pointer:number;startX:number;startY:number;dx:number;dy:number;moved:boolean};

export default function FloorDraftEditor({accountId,listingId,seed}:Props){
  const key=floorStorageKey(accountId,listingId);
  const [plan,setPlan]=useState(()=>createFloor(seed));
  const [zone,setZone]=useState(plan.pieces[0]?.zone||plan.zones[0]);
  const [selectedId,select]=useState<string|null>(null);
  const [newZone,setNewZone]=useState('');
  const [note,setNote]=useState('');
  const [dirty,setDirty]=useState(false);
  const [ready,setReady]=useState(false);
  const [target,setTarget]=useState<{x:number;y:number}|null>(null);
  const drag=useRef<Drag|null>(null);
  const board=useRef<HTMLDivElement|null>(null);

  useEffect(()=>{
    try{
      const saved=restoreFloor(localStorage.getItem(key));
      if(saved){setPlan(saved);setZone(saved.pieces[0]?.zone||saved.zones[0]);setNote('Borrador guardado en este navegador.');}
    }catch{setNote('El navegador no permite guardar borradores. Puedes editar el plano durante esta sesión.');}
    setReady(true);
  },[key]);

  const selection=plan.pieces.find(p=>p.id===selectedId);
  const visible=plan.pieces.filter(p=>p.zone===zone);
  function update(next:Draft,success:string,error:string){
    if(next===plan){setNote(error);return false;}
    setPlan(next);setDirty(true);setNote(success);return true;
  }
  function place(id:string,x:number,y:number){
    const name=plan.pieces.find(p=>p.id===id)?.label||'Pieza';
    return update(movePiece(plan,id,x,y),`${name}: fila ${y}, columna ${x}.`,'Esa casilla no está disponible o la pieza ya está ahí.');
  }
  function save(){
    try{localStorage.setItem(key,JSON.stringify(plan));setDirty(false);setNote('Borrador guardado en este navegador.');}
    catch{setNote('No se pudo guardar en este navegador. El borrador sigue visible mientras no cierres esta página.');}
  }
  function layoutExample(){
    if(plan.pieces.length)return;
    const demo=createFloor(EXAMPLE);
    const withZones=plan.zones.reduce(addZone,demo);
    const withBar=addPiece(withZones,'bar','Barra','barra-ejemplo');
    const withStool=addPiece(withBar,'stool','Barra','taburete-ejemplo');
    setPlan(withStool);setZone('Salón');select(null);setDirty(true);
    setNote('Ejemplo cargado en el borrador. No cambia tus mesas operativas.');
  }
  function create(kind:FloorKind){
    const id=globalThis.crypto.randomUUID();
    if(update(addPiece(plan,kind,zone,id),`${FLOOR_PALETTE[kind].label}: pieza añadida en ${zone}.`,'No quedan casillas disponibles en esta zona.'))select(id);
  }
  function keyMove(ev:KeyboardEvent<HTMLButtonElement>,id:string){
    const offset=ARROWS[ev.key as keyof typeof ARROWS];
    const p=plan.pieces.find(p=>p.id===id);
    if(!offset||!p)return;
    ev.preventDefault();select(id);place(id,p.x+offset[0],p.y+offset[1]);
  }
  function readCell(ev:PointerEvent<HTMLButtonElement>,d:Drag){
    const b=board.current?.getBoundingClientRect();
    if(!b||b.width<=0||b.height<=0)return null;
    const x=Math.floor((ev.clientX-d.dx-b.left)/b.width*FLOOR_SIZE)+1;
    const y=Math.floor((ev.clientY-d.dy-b.top)/b.height*FLOOR_SIZE)+1;
    return x>=1&&x<=FLOOR_SIZE&&y>=1&&y<=FLOOR_SIZE?{x,y}:null;
  }
  function start(ev:PointerEvent<HTMLButtonElement>,id:string){
    if(!ev.isPrimary||ev.button!==0||drag.current)return;
    const rect=ev.currentTarget.getBoundingClientRect();
    select(id);
    drag.current={id,pointer:ev.pointerId,startX:ev.clientX,startY:ev.clientY,dx:ev.clientX-rect.left-rect.width/2,dy:ev.clientY-rect.top-rect.height/2,moved:false};
    ev.currentTarget.setPointerCapture(ev.pointerId);
  }
  function track(ev:PointerEvent<HTMLButtonElement>){
    const d=drag.current;
    if(!d||d.pointer!==ev.pointerId)return;
    if(Math.hypot(ev.clientX-d.startX,ev.clientY-d.startY)>5)d.moved=true;
    if(d.moved)setTarget(readCell(ev,d));
  }
  function end(ev:PointerEvent<HTMLButtonElement>,canceled=false){
    const d=drag.current;
    if(d?.pointer!==ev.pointerId)return;
    drag.current=null;setTarget(null);
    if(ev.currentTarget.hasPointerCapture(ev.pointerId))ev.currentTarget.releasePointerCapture(ev.pointerId);
    if(!canceled&&d.moved){
      const cell=readCell(ev,d);
      if(cell)place(d.id,cell.x,cell.y);else setNote('Suelta la pieza dentro del plano.');
    }
  }

  return <section className={ui.editor} aria-labelledby="floor-draft-title">
    <header className={ui.hero}>
      <div><span className={ui.tag}>BORRADOR VISUAL</span><h3 id="floor-draft-title">Diseña el plano del salón</h3><p>Organiza tus mesas, booths, barra y sillas por zona.</p></div>
      <div className={ui.save}><button disabled={!ready||!dirty} type="button" onClick={save}>Guardar borrador</button><span>{dirty?'Sin guardar':'Guardado local solamente'}</span></div>
    </header>
    <p className={ui.disclaimer}>Este plano queda en este navegador, para esta cuenta y negocio. No modifica las mesas operativas ni la disponibilidad de reservas.</p>
    <div className={ui.zoneRow}>
      <div className={ui.zones} role="group" aria-label="Zonas del plano">
        {plan.zones.map(z=><button type="button" key={z} aria-pressed={z===zone} onClick={()=>{setZone(z);select(null);setNote('Zona '+z+'.');}}>{z}</button>)}
      </div>
      <form className={ui.newZone} onSubmit={(ev)=>{
        ev.preventDefault();
        const result=addZone(plan,newZone);
        if(update(result,'Zona añadida.','Escribe un nombre nuevo para la zona.')){setZone(result.zones.at(-1)!);setNewZone('');select(null);}
      }}>
        <input value={newZone} onChange={ev=>setNewZone(ev.target.value)} maxLength={40} placeholder="Ej. Patio" aria-label="Nueva zona"/>
        <button type="submit">Añadir zona</button>
      </form>
    </div>
    <fieldset className={ui.palette}>
      <legend>Añadir al plano</legend>
      {(Object.keys(FLOOR_PALETTE) as FloorKind[]).map(kind=><button type="button" disabled={!ready} key={kind} onClick={()=>create(kind)}><span aria-hidden="true">{icons[kind]}</span>{FLOOR_PALETTE[kind].label}</button>)}
    </fieldset>
    <div className={ui.work}>
      <div>
        <div className={ui.boardTitle}><h4>Plano · {zone}</h4><span>{visible.length} piezas · {floorSeats(visible)} asientos</span></div>
        <p id="floor-draft-hint" className={ui.hint}>Arrastra una pieza con el mouse o el dedo. También puedes seleccionarla y moverla con las flechas.</p>
        <div className={ui.board} ref={board} aria-label={'Plano de '+zone} aria-describedby="floor-draft-hint" role="group">
          {!visible.length&&!target&&<div className={ui.empty}>Esta zona está vacía. Añade una pieza arriba.</div>}
          {target&&<div className={ui.drop} aria-hidden="true" data-blocked={visible.some(p=>p.id!==selectedId&&p.x===target.x&&p.y===target.y)} style={{gridColumn:target.x,gridRow:target.y}}/>}
          {visible.map(p=><button key={p.id} type="button" className={ui.piece} data-kind={p.kind} aria-pressed={selectedId===p.id} aria-label={`${p.label}${p.seats?', '+p.seats+' asientos':''}, fila ${p.y}, columna ${p.x}`} title={p.label} style={{gridColumn:p.x,gridRow:p.y}}
            onClick={()=>select(p.id)} onKeyDown={ev=>keyMove(ev,p.id)} onPointerDown={ev=>start(ev,p.id)} onPointerMove={track} onPointerUp={ev=>end(ev)} onPointerCancel={ev=>end(ev,true)} onLostPointerCapture={()=>{if(drag.current?.id===p.id){drag.current=null;setTarget(null);}}}>
              <span aria-hidden="true" className={ui.glyph}>{icons[p.kind]}</span><b>{p.label}</b>{p.seats>0&&<span className={ui.seats} aria-hidden="true">{p.seats}</span>}
          </button>)}
        </div>
      </div>
      <aside className={ui.settings} aria-label="Editar pieza">
        {selection?<><h4>{selection.label}</h4>
          <label>Nombre<input key={selection.id} maxLength={30} defaultValue={selection.label} onBlur={ev=>{
            if(!ev.target.value.trim()){ev.target.value=selection.label;return;}
            const next=renamePiece(plan,selection.id,ev.target.value);
            if(next!==plan)update(next,'Nombre actualizado.','');
          }} /></label>
          <label>Mover a otra zona<select value={selection.zone} onChange={ev=>{
            if(update(changeZone(plan,selection.id,ev.target.value),'Pieza movida a otra zona.','No quedan casillas disponibles en esa zona.'))setZone(ev.target.value);
          }}>{plan.zones.map(z=><option key={z}>{z}</option>)}</select></label>
          {canSize(selection.kind)?<><label>Capacidad<input key={selection.id+'-'+selection.seats} type="number" min={1} max={20} defaultValue={selection.seats} onBlur={ev=>{
            const n=Number(ev.target.value);
            if(n===selection.seats)return;
            if(!update(resizePiece(plan,selection.id,n),'Capacidad actualizada.','Escribe una capacidad entre 1 y 20.'))ev.target.value=String(selection.seats);
          }}/></label>
          <div className={ui.quickSeats} aria-label="Capacidades rápidas" role="group">{FLOOR_PRESETS.map(n=><button type="button" key={n} aria-pressed={n===selection.seats} onClick={()=>{if(n!==selection.seats)update(resizePiece(plan,selection.id,n),'Capacidad actualizada.','No se pudo cambiar la capacidad.');}}>{n}</button>)}</div></>:<p>{selection.seats?'Cuenta como un asiento individual.':'La barra no suma asientos; añade taburetes.'}</p>}
          <div><span className={ui.position}>Fila {selection.y} · Columna {selection.x}</span><div className={ui.arrows} role="group" aria-label="Mover sin arrastrar">
            {([['←','Izquierda',-1,0],['↑','Arriba',0,-1],['↓','Abajo',0,1],['→','Derecha',1,0]] as const).map(([arrow,name,dx,dy])=><button type="button" key={name} aria-label={'Mover '+name.toLowerCase()} onClick={()=>place(selection.id,selection.x+dx,selection.y+dy)}>{arrow}</button>)}
          </div></div>
          <button type="button" className={ui.remove} onClick={()=>{update(removePiece(plan,selection.id),'Pieza quitada del borrador.','');select(null);}}>Quitar del borrador</button>
        </>:<><h4>Editar pieza</h4><p>Selecciona cualquier mesa, barra o silla para cambiar su nombre, capacidad o posición.</p>{!plan.pieces.length&&<button type="button" disabled={!ready} onClick={layoutExample}>Cargar ejemplo</button>}</>}
      </aside>
    </div>
    <p role="status" aria-live="polite" className={ui.status}>{note}</p>
  </section>;
}
