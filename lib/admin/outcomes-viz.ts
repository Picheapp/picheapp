type Count = number | null | undefined;
type Counts = Record<string,Count>;
const moneyGroups = [
  ['freeConfirmed','Importe $0','#2563eb'],
  ['pricedConfirmed','Importe mayor a $0','#7c3aed'],
  ['unpricedConfirmed','Sin importe','#0891b2'],
] as const;
const measured = (n:Count): n is number => typeof n==='number'&&Number.isFinite(n)&&n>=0;

export function bookingMix(c:Counts) {
  const total=c.confirmed;
  const values=moneyGroups.map(([key])=>c[key]);
  if (!measured(total)||!values.every(measured)||values.reduce((a,b)=>a+b,0)!==total) return {kind:'unavailable'} as const;
  if (!total) return {kind:'empty'} as const;
  let cursor=0;
  const parts=moneyGroups.map(([,label,color],i)=>{
    const count=values[i],start=cursor,pct=100*count/total;
    cursor+=count;
    return {label,color,count,pct,start:100*start/total,end:100*cursor/total};
  });
  return {kind:'ready',total,parts} as const;
}

export function independentBars(values:Count[]) {
  const max=Math.max(1,...values.filter(measured));
  return values.map(value=>({value,width:measured(value)?100*value/max:null}));
}
