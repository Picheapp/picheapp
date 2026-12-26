export const FLOOR_SIZE=8;
export const FLOOR_PALETTE={
  round:{label:'Mesa redonda',seats:4},
  square:{label:'Mesa cuadrada',seats:4},
  rect:{label:'Mesa rectangular',seats:6},
  booth:{label:'Booth',seats:4},
  bar:{label:'Barra',seats:0},
  stool:{label:'Taburete',seats:1},
  chair:{label:'Silla',seats:1},
} as const;
export const FLOOR_PRESETS=[2,4,6,8] as const;
const START_ZONES=['Salón','Terraza','Barra'];
const MAX_PIECES=512;
const MAX_ZONES=32;
export type FloorKind=keyof typeof FLOOR_PALETTE;
export type FloorPiece={id:string;label:string;zone:string;seats:number;x:number;y:number;kind:FloorKind};
export type FloorDraft={version:1;zones:string[];pieces:FloorPiece[]};
type FloorSeed={id:string;label:string;zone:string;seats:number;x:number;y:number;shape:string};
const cell=(n:number)=>Number.isInteger(n)&&n>=1&&n<=FLOOR_SIZE;
const clean=(s:string,max:number)=>s.trim().replace(/\s+/g,' ').slice(0,max);
export const floorStorageKey=(account:string,listing:string)=>'pichea:floor-draft:v1:'+JSON.stringify([account,listing]);
export const floorSeats=(pieces:readonly FloorPiece[])=>pieces.reduce((n,p)=>n+p.seats,0);
export function canSize(kind:FloorKind){return kind!=='bar'&&kind!=='stool'&&kind!=='chair';}
function validCapacity(kind:FloorKind,n:number){return canSize(kind)?Number.isInteger(n)&&n>=1&&n<=20:n===FLOOR_PALETTE[kind].seats;}
function zoneKey(value:string){return value.toLocaleLowerCase('es-PR');}
function occupied(plan:FloorDraft,except:string,zone:string,x:number,y:number){return plan.pieces.some(p=>p.id!==except&&p.zone===zone&&p.x===x&&p.y===y);}
function freeCell(plan:FloorDraft,zone:string){
  for(let y=1;y<=FLOOR_SIZE;y++) for(let x=1;x<=FLOOR_SIZE;x++) if(!occupied(plan,'',zone,x,y)) return {x,y};
  return null;
}
export function addZone(plan:FloorDraft,label:string){
  const zone=clean(label,40);
  if(!zone||plan.zones.length>=MAX_ZONES||plan.zones.some(s=>zoneKey(s)===zoneKey(zone)))return plan;
  return {...plan,zones:[...plan.zones,zone]};
}
export function createFloor(seed:readonly FloorSeed[]):FloorDraft{
  let plan:FloorDraft={version:1,zones:[...START_ZONES],pieces:[]};
  for(const t of seed.slice(0,MAX_PIECES)){
    const zone=clean(t.zone,40)||'Salón';
    plan=addZone(plan,zone);
    const actualZone=plan.zones.find(v=>zoneKey(v)===zoneKey(zone));
    const label=clean(t.label,30);
    const kind=t.shape==='rect'?'rect':'round';
    if(!actualZone||!t.id||!label||!validCapacity(kind,t.seats)||!cell(t.x)||!cell(t.y)||occupied(plan,'',actualZone,t.x,t.y)||plan.pieces.some(p=>p.id===t.id)) continue;
    plan.pieces.push({id:t.id,label,kind,zone:actualZone,seats:t.seats,x:t.x,y:t.y});
  }
  return plan;
}
export function addPiece(plan:FloorDraft,kind:FloorKind,zone:string,id:string):FloorDraft{
  if(!id||id.length>100||plan.pieces.length>=MAX_PIECES||plan.pieces.some(p=>p.id===id)||!plan.zones.includes(zone))return plan;
  const pos=freeCell(plan,zone);
  if(!pos)return plan;
  const {label,seats}=FLOOR_PALETTE[kind];
  const used=new Set(plan.pieces.map(p=>zoneKey(p.label)));
  let i=1;while(used.has(zoneKey(label+' '+i)))i++;
  return {...plan,pieces:[...plan.pieces,{id,label:label+' '+i,kind,zone,seats,...pos}]};
}
function patchPiece(plan:FloorDraft,id:string,patch:Partial<FloorPiece>){
  if(!plan.pieces.some(p=>p.id===id))return plan;
  return {...plan,pieces:plan.pieces.map(p=>p.id===id?{...p,...patch}:p)};
}
export function movePiece(plan:FloorDraft,id:string,x:number,y:number){
  const p=plan.pieces.find(p=>p.id===id);
  if(!p||!cell(x)||!cell(y)||(p.x===x&&p.y===y)||occupied(plan,id,p.zone,x,y))return plan;
  return patchPiece(plan,id,{x,y});
}
export function changeZone(plan:FloorDraft,id:string,zone:string){
  const p=plan.pieces.find(p=>p.id===id);
  if(!p||p.zone===zone||!plan.zones.includes(zone))return plan;
  const pos=freeCell(plan,zone);
  return pos?patchPiece(plan,id,{zone,...pos}):plan;
}
export function renamePiece(plan:FloorDraft,id:string,value:string){
  const label=clean(value,30),p=plan.pieces.find(p=>p.id===id);
  if(!p||!label||p.label===label)return plan;
  return patchPiece(plan,id,{label});
}
export function resizePiece(plan:FloorDraft,id:string,seats:number){
  const p=plan.pieces.find(p=>p.id===id);
  if(!p||seats===p.seats||!validCapacity(p.kind,seats))return plan;
  return patchPiece(plan,id,{seats});
}
export function removePiece(plan:FloorDraft,id:string){return {...plan,pieces:plan.pieces.filter(p=>p.id!==id)};}
export function restoreFloor(raw:string|null):FloorDraft|null{
  if(!raw||raw.length>180000)return null;
  try{
    const r=JSON.parse(raw);
    if(!r||r.version!==1||!Array.isArray(r.zones)||!Array.isArray(r.pieces))return null;
    let plan=createFloor([]);
    for(const z of r.zones.slice(0,MAX_ZONES)) if(typeof z==='string')plan=addZone(plan,z);
    for(const p of r.pieces.slice(0,MAX_PIECES)){
      if(!p||typeof p.id!=='string'||!p.id||p.id.length>100||typeof p.label!=='string'||!clean(p.label,30)||typeof p.zone!=='string'||!plan.zones.includes(p.zone)||typeof p.kind!=='string'||!Object.hasOwn(FLOOR_PALETTE,p.kind)||!cell(p.x)||!cell(p.y)||!validCapacity(p.kind,p.seats)||plan.pieces.some(q=>q.id===p.id)||occupied(plan,'',p.zone,p.x,p.y))continue;
      plan.pieces.push({id:p.id,label:clean(p.label,30),zone:p.zone,seats:p.seats,x:p.x,y:p.y,kind:p.kind});
    }
    return plan;
  }catch{return null;}
}
