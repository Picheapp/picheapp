export const PULSE_MINUTES = 5;
export const PULSE_ACTION_DAYS = 30;
const FIVE_MIN = PULSE_MINUTES * 60_000;
const PR = 'America/Puerto_Rico';

export function puertoRicoMidnight(now: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: PR, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = (type: string) => parts.find(p => p.type === type)?.value;
  // Puerto Rico remains on AST (UTC−04:00) year-round.
  return new Date(`${part('year')}-${part('month')}-${part('day')}T00:00:00-04:00`).toISOString();
}

export function activeBrowsers(rows: readonly { visitor: string | null; created_at: string }[], now: Date) {
  const end = now.getTime();
  const seen = new Set<string>();
  for (const row of rows) {
    const stamp = Date.parse(row.created_at);
    if (row.visitor && stamp >= end - FIVE_MIN && stamp <= end) seen.add(row.visitor);
  }
  return seen.size;
}

export function topPulseActions(rows: readonly { kind: string }[], allowed: readonly string[]) {
  const rank = new Map(allowed.map((kind, i) => [kind, i]));
  const n = new Map<string, number>();
  for (const { kind } of rows) if (rank.has(kind)) n.set(kind, (n.get(kind) || 0) + 1);
  return [...n].map(([kind,count]) => ({kind,count}))
    .sort((a,b) => b.count - a.count || (rank.get(a.kind) ?? 0) - (rank.get(b.kind) ?? 0)).slice(0,3);
}

export function canReadPulse(profile: { role: string; banned: boolean } | null, envAdmin: boolean) {
  if (profile?.banned) return false;
  return envAdmin || profile?.role === 'admin' || profile?.role === 'sysadmin';
}

export type AdminPulseData = {
  observed: number | null;
  visitsToday: number | null;
  published: number | null;
  actions: { kind: string; label: string; count: number }[] | null;
  checkedAt: string;
};
