export type Hours = { start: string; end: string };
export type ResourceBlock = { date: string; start?: string; end?: string };
export type ResourceSchedule = { week: Record<number, Hours> | null; blocks: ResourceBlock[] };

export const isClock = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export function isDate(date: unknown): date is string {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date+'T12:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,10) === date;
}
export function isWindow(start: unknown, end: unknown) {
  return isClock(start) && isClock(end) && start < end;
}
export function readSchedule(raw: unknown): ResourceSchedule | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as ResourceSchedule;
  if (!Array.isArray(item.blocks) || item.blocks.length > 60) return null;
  if (item.blocks.some(b=>!b || !isDate(b.date) || ((b.start || b.end) && !isWindow(b.start,b.end)))) return null;
  if (item.week !== null && (!item.week || typeof item.week !== 'object' ||
    Object.entries(item.week).some(([day,v])=>!/^[0-6]$/.test(day) || !v || !isWindow(v.start,v.end)))) return null;
  return item;
}
export function resourceAvailable(raw: unknown,date: string,start: string,duration: number) {
  if (!isDate(date) || !isClock(start)) return false;
  const schedule=readSchedule(raw);
  if (!schedule) return raw == null;
  const day=new Date(date+'T12:00:00Z').getUTCDay();
  const n=(t:string)=>60*Number(t.slice(0,2))+Number(t.slice(3));
  const end=n(start)+Math.max(15, Math.min(240,duration || 60));
  const hours=schedule.week?.[day];
  if (schedule.week && (!hours || start<hours.start || end>n(hours.end)))return false;
  return !schedule.blocks.some(b=>b.date===date&&(!b.start||!b.end|| (n(start)<n(b.end)&&end>n(b.start))));
}
