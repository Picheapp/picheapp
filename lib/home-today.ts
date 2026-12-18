export type PlanKind = 'eat' | 'out' | 'free';
export type HomePlan = { id: string; name: string; town: string; kind: PlanKind; href: string; day?: string; note?: string };

const date = new Intl.DateTimeFormat('en-CA', {timeZone:'America/Puerto_Rico', year:'numeric', month:'2-digit', day:'2-digit'});
export const prDay = (d: Date) => date.format(d);

function townKey(v: string) {
  return v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
}

export function pickHomePlans(candidates: HomePlan[], town: string | null, today: string) {
  const key = townKey(town ?? '');
  const available = candidates.filter(c => !c.day || c.day === today);
  const used = new Set<string>();
  const chosen: HomePlan[] = [];
  // Reserve a confirmed free event first so it is not also shown as an outing.
  for (const kind of ['free','eat','out'] as const) {
    let items = available.filter(c=>c.kind===kind&&!used.has(c.id));
    // A published event takes precedence over an undated nightlife listing.
    if(kind==='out'&&items.some(c=>c.day===today)) items=items.filter(c=>c.day===today);
    const best = (key && items.find(c=>townKey(c.town)===key)) || items[0];
    if (best) { chosen.push(best); used.add(best.id); }
  }
  return ['eat','out','free'].flatMap(kind=>chosen.filter(c=>c.kind===kind));
}
