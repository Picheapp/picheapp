// All calendar windows are expressed in Puerto Rico time (AST, UTC-4).
const offset = 4 * 3600_000;
const dayMs = 86_400_000;
export function homeWeekend(now = new Date()) {
  const pr = new Date(now.getTime() - offset);
  const day = pr.getUTCDay();
  const delta = day === 0 ? -2 : day === 6 ? -1 : 5 - day;
  const friday = Date.UTC(pr.getUTCFullYear(),pr.getUTCMonth(),pr.getUTCDate() + delta) + offset;
  return { start:new Date(Math.max(friday,now.getTime())).toISOString(), end:new Date(friday + 3 * dayMs).toISOString(), friday:new Date(friday).toISOString() };
}

export function homeTodayWindow(now = new Date()) {
  const pr = new Date(now.getTime() - offset);
  const dayStart = Date.UTC(pr.getUTCFullYear(),pr.getUTCMonth(),pr.getUTCDate()) + offset;
  return { start:now.toISOString(), end:new Date(dayStart + dayMs).toISOString() };
}

export type HomeWeekendEvent = { id:string; title:string; starts_at:string; venue:string|null; town:string|null };
export type HomeEditorialEvent = {
  slug:string; title:string; startsAt:string; endsAt:string; town:string; venue:string;
  date:string; time?:string; source:string;
};

/** Includes multi-day events already in progress, not just events that begin in the window.
 * The published date range is not a guarantee of daily hours. Always link to the official schedule. */
export function pickEditorialEventsInWindow<E extends HomeEditorialEvent>(
  events:E[], window:{start:string;end:string}
): E[] {
  const start=Date.parse(window.start), end=Date.parse(window.end);
  return events.filter(e => {
    const a=Date.parse(e.startsAt), b=Date.parse(e.endsAt);
    return Number.isFinite(a) && Number.isFinite(b) && b>a && a<end && b>start;
  }).sort((a,b)=>Date.parse(a.startsAt)-Date.parse(b.startsAt));
}

export function weekendEventRows(native:HomeWeekendEvent[], editorial:HomeEditorialEvent[], now = new Date()) {
  const window=homeWeekend(now);
  const start=Date.parse(window.start), end=Date.parse(window.end);
  return [
    ...native.filter(e=>Date.parse(e.starts_at)>=start&&Date.parse(e.starts_at)<end)
      .map(e=>({kind:'native' as const,event:e,sort:Date.parse(e.starts_at)})),
    ...pickEditorialEventsInWindow(editorial,window)
      .map(e=>({kind:'editorial' as const,event:e,sort:Date.parse(e.startsAt)})),
  ].sort((a,b)=>a.sort-b.sort);
}

/** Existing callers still receive the first three upcoming native events. */
export function pickHomeWeekendEvents(events:HomeWeekendEvent[], now = new Date()) {
  return weekendEventRows(events,[],now).flatMap(row=>row.kind==='native'?[row.event]:[]).slice(0,3);
}
