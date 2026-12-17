// The map groups identical coordinates without rounding or moving any location.
export function groupPins<T extends {lat:number;lng:number}>(pins:T[]):T[][] {
  const groups=new Map<string,T[]>();
  for(const p of pins){
    const key=`${p.lat},${p.lng}`;
    const group=groups.get(key);
    if(group)group.push(p);else groups.set(key,[p]);
  }
  return [...groups.values()];
}
