const PR = 'America/Puerto_Rico';
const dayMs = 86_400_000;

export function puertoRicoPeriods(now: Date): {today: string; week: string} {
  const [year,month,day] = now.toLocaleDateString('en-CA',{timeZone:PR}).split('-').map(Number);
  // Puerto Rico observes AST (UTC−04:00) throughout the year.
  const midnight = new Date(Date.UTC(year,month-1,day,4));
  const daysSinceMonday = (midnight.getUTCDay()+6)%7;
  return {today:midnight.toISOString(),week:new Date(midnight.getTime()-daysSinceMonday*dayMs).toISOString()};
}

export type PeriodMetrics = { visits: number | null; accounts: number | null; listings: number | null };
export type FixedStatsTotals = Record<'today'|'week'|'all', PeriodMetrics>;
