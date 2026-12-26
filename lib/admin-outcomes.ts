export type Counts = Record<string, number | null>;
export type AdCounters = { placement: string | null; format?: string | null; views: number | null; clicks: number | null };
export type VisitEvidence = { visitor: string | null; created_at: string };
const prDay = new Intl.DateTimeFormat('en-CA', {timeZone:'America/Puerto_Rico',year:'numeric',month:'2-digit',day:'2-digit'});
export const datePR=(date: Date)=>prDay.format(date);
const dayIndex=(day: string)=>Date.parse(day+'T00:00:00Z')/86400000;

export function cohortRetention(rows: readonly VisitEvidence[], todayPR: string) {
 const today=dayIndex(todayPR);
 const people = new Map<string, Set<number>>();
 for (const row of rows) {
  if(!row.visitor) continue;
  const d = new Date(row.created_at);
  if (!Number.isFinite(+d)) continue;
  const index=dayIndex(datePR(d));
  if(index>=today) continue; // Do not interpret the incomplete current day as a complete window.
  if (!people.has(row.visitor)) people.set(row.visitor,new Set());
  people.get(row.visitor)!.add(index);
 }
 const calc=(n:number)=>{
  let eligible=0,returned=0;
  for(const days of people.values()) {
   const first=Math.min(...days);
   if (today-first<=n) continue;
   eligible++;
   if([...days].some(d=>d>first&&d<=first+n)) returned++;
  }
  return {eligible,returned};
 };
 return {d7:calc(7),d30:calc(30)};
}

const knownFormats=new Set(['home','hero','full','page','bar','search','listing']);
export function adPlacementTotals(rows: readonly AdCounters[]) {
 const placements=new Map<string,{views:number;clicks:number}>();
 for(const row of rows) {
  const placement=row.format&&knownFormats.has(row.format)?row.format:row.placement&&knownFormats.has(row.placement)?row.placement:'otros';
  const agg=placements.get(placement)??{views:0,clicks:0};
  agg.views+=Math.max(0,Number(row.views)||0);
  agg.clicks+=Math.max(0,Number(row.clicks)||0);
  placements.set(placement,agg);
 }
 return [...placements].map(([placement, agg])=>({placement, ...agg, rate:agg.views>0?100*agg.clicks/agg.views:null}));
}

export type OutcomeReport = {
 counts: Counts;
 retention: ReturnType<typeof cohortRetention> | null;
 ads: ReturnType<typeof adPlacementTotals> | null;
};
