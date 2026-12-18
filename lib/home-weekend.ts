// Mirrors the Fin de Semana page: Friday–Sunday in Puerto Rico (AST, UTC-4).
export function homeWeekend(now = new Date()) {
  const offset = 4 * 3600_000;
  const pr = new Date(now.getTime() - offset);
  const day = pr.getUTCDay();
  const delta = day === 0 ? -2 : day === 6 ? -1 : 5 - day;
  const friday = Date.UTC(pr.getUTCFullYear(),pr.getUTCMonth(),pr.getUTCDate() + delta) + offset;
  return { start:new Date(Math.max(friday,now.getTime())).toISOString(), end:new Date(friday + 3 * 86_400_000).toISOString() };
}

export type HomeWeekendEvent = { id:string; title:string; starts_at:string; venue:string|null; town:string|null };

/** Input is Home’s existing approved-event query; never product listings or sample data. */
export function pickHomeWeekendEvents(events:HomeWeekendEvent[], now = new Date()) {
  const {start,end}=homeWeekend(now);
  const from=Date.parse(start), until=Date.parse(end);
  return events.filter(e => {
    const ts=Date.parse(e.starts_at);
    return ts>=from && ts<until;
  }).sort((a,b) => Date.parse(a.starts_at)-Date.parse(b.starts_at)).slice(0,3);
}
