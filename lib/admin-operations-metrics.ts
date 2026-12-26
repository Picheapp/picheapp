export const queueSources = [
  { key: 'reports', label: 'Reportes abiertos', table: 'reports', status: 'open', href: '/admin?tab=reportes' },
  { key: 'reviews', label: 'Reseñas reportadas', table: 'reviews', status: 'reported', href: '/admin?tab=resenas' },
  { key: 'claims', label: 'Reclamos de negocios', table: 'claims', status: 'pending', href: '/admin?tab=reclamos' },
  { key: 'listings', label: 'Negocios por aprobar', table: 'listings', status: 'pending', href: '/admin?tab=negocios&status=pending' },
  { key: 'events', label: 'Eventos por aprobar', table: 'events', status: 'pending', href: '/admin?tab=eventos' },
  { key: 'classifieds', label: 'Clasificados por aprobar', table: 'classifieds', status: 'pending', href: '/admin?tab=clasificados' },
] as const;
export const TARGET_HOURS = 24;
export type Measurement = {key:string; count:number|null; overdue:number|null; oldest:string|null};
export type QueueRow = Measurement & {label:string; href:string};
export function ageHours(stamp: string | null, now: number) {
  const ms = stamp ? now-Date.parse(stamp) : NaN;
  return Number.isFinite(ms) && ms>=0 ? Math.floor(ms/3600000) : null;
}
export function sortQueues<T extends Measurement>(items: readonly T[]) {
  function priority(row: T) {
    if(row.count===null) return 4;
    if(row.count===0) return 3;
    if(row.key==='reports') return 0;
    return (row.overdue??0)>0?1:2;
  }
  return [...items].sort((a,b)=>priority(a)-priority(b) || (a.oldest??'~').localeCompare(b.oldest??'~'));
}
export type InventoryRow = { id:string; name?:string; town?:string; claimed?:boolean; photo_url?:string|null; hours?:string|null; week_hours?:unknown; lat?:number|null; lng?:number|null };
export function listingGaps(x: InventoryRow) {
  const hasWeek=Array.isArray(x.week_hours) && x.week_hours.length===7 && x.week_hours.some(day=>Array.isArray(day)&&day.length===2&&day.every(s=>typeof s==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s)));
  const point=typeof x.lat==='number'&&typeof x.lng==='number'&&Number.isFinite(x.lat)&&Number.isFinite(x.lng)&&Math.abs(x.lat)<=90&&Math.abs(x.lng)<=180&&!(x.lat===0&&x.lng===0);
  return {missingPhoto:!x.photo_url?.trim(), missingHours:!(x.hours?.trim()||hasWeek), missingPoint:!point};
}
export function directoryHealth(rows: readonly InventoryRow[]) {
  let claimed=0, missingPhoto=0, missingHours=0, missingPoint=0;
  for(const row of rows){
    const g=listingGaps(row);
    if(row.claimed)claimed++;
    if(g.missingPhoto)missingPhoto++;
    if(g.missingHours)missingHours++;
    if(g.missingPoint)missingPoint++;
  }
  return {published:rows.length,claimed,missingPhoto,missingHours,missingPoint};
}
