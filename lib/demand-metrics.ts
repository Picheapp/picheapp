export const DEMAND_KINDS = ['demand_none_v1','demand_shown_v1','demand_open_v1','acquisition_v1'] as const;
export const ACQ_SOURCES = ['google','instagram','facebook','tiktok','pichea_qr','referral','newsletter','direct','other'] as const;
export const ACQ_MEDIA = ['paid','organic','social','qr','referral','email','direct','unknown'] as const;
export const ACQ_CAMPAIGNS = ['directorio','ofertas','eventos','negocios','lanzamiento'] as const;
export const SEARCH_TOKEN = /^demand:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const TEN_MINUTES = 10 * 60_000;
export function allowMetricValue<T extends readonly string[]>(v: unknown, keys: T): T[number] | null {
 if (typeof v !== 'string' || v.length > 80) return null;
 const norm = v.trim().toLowerCase();
 return (keys as readonly string[]).includes(norm) ? norm as T[number] : null;
}

const DISTRICTS: Record<string,string> = {
 'viejo san juan':'san juan','puerta de tierra':'san juan',condado:'san juan',miramar:'san juan',
 santurce:'san juan','ocean park':'san juan','hato rey':'san juan','río piedras':'san juan','isla verde':'carolina',
 piñones:'loíza',guavate:'cayey','la parguera':'lajas',
};
export function municipality(value:unknown, officialKeys:readonly string[]) {
 const place = allowMetricValue(value,officialKeys);
 return place ? DISTRICTS[place] ?? place : null;
}

export function attributionFor(params: URLSearchParams, referrer: string, origin: string) {
 const tagged = allowMetricValue(params.get('utm_source'), ACQ_SOURCES);
 const medium = allowMetricValue(params.get('utm_medium'), ACQ_MEDIA) ??
  (/^(cpc|ppc|paid_social)$/.test(params.get('utm_medium') ?? '') ? 'paid' : null);
 const campaign = allowMetricValue(params.get('utm_campaign'), ACQ_CAMPAIGNS);
 if (tagged && tagged !== 'direct' && tagged !== 'other') {
  return { source:tagged, medium:medium ?? 'unknown', campaign };
 }
 if (!referrer) return { source:'direct',medium:'direct',campaign:null };
 let url: URL;
 try { url = new URL(referrer); } catch { return { source:'other',medium:'unknown',campaign:null }; }
 if (!['http:','https:'].includes(url.protocol)) return { source:'other',medium:'unknown',campaign:null };
 const host = url.hostname.toLowerCase();
 if (url.origin === origin || host === 'picheapp.com' || host === 'www.picheapp.com') return null;
 if (/(^|\.)google\.(?:com|com\.pr)$/.test(host)) return { source:'google',medium:'organic',campaign:null };
 for (const domain of ['instagram','facebook','tiktok'] as const) {
  if (host === domain+'.com' || host.endsWith('.'+domain+'.com')) return { source:domain,medium:'social',campaign:null };
 }
 return { source:'other',medium:'unknown',campaign:null };
}

type DemandRow = { kind:string; listing_id:string|null; visitor:string|null; q:string|null; town:string|null; created_at:string };
type Totals = { searches:number; noResults:number; noOpen:number; opened:number };
const empty = (): Totals => ({ searches:0,noResults:0,noOpen:0,opened:0 });
function add(target:Totals, shown:boolean, opened:boolean) {
 target.searches++;
 if (!shown) target.noResults++;
 else if (opened) target.opened++;
 else target.noOpen++;
}

export function summarizeDemand(input: readonly DemandRow[], now:number, mins = TEN_MINUTES) {
 const unique = new Map<string,DemandRow>();
 const opens = new Map<string,number[]>();
 for (const r of input) {
  if (!r.listing_id || !SEARCH_TOKEN.test(r.listing_id) || !r.visitor) continue;
  const stamp = Date.parse(r.created_at);
  if (!Number.isFinite(stamp) || stamp > now) continue;
  const id = `${r.visitor}\n${r.listing_id}`;
  if (r.kind === 'demand_open_v1') {
   const saved = opens.get(id) ?? [];
   saved.push(stamp); opens.set(id,saved);
  } else if (r.kind === 'demand_none_v1' || r.kind === 'demand_shown_v1') {
   const existing = unique.get(id);
   if (!existing || stamp < Date.parse(existing.created_at)) unique.set(id,r);
  }
 }
 const totals=empty();
 const segments = new Map<string,{ category:string|null;town:string|null } & Totals>();
 let pending=0;
 for (const [id,r] of unique.entries()) {
  const stamp=Date.parse(r.created_at);
  const shown=r.kind==='demand_shown_v1';
  const opened=shown && (opens.get(id) ?? []).some(t => t>=stamp && t<=stamp+mins);
  // Wait for the window to close before concluding no open was recorded.
  if (shown && !opened && now-stamp<mins) { pending++; continue; }
  add(totals,shown,opened);
  if (r.q || r.town) {
   const key=JSON.stringify([r.q,r.town]);
   const row=segments.get(key) ?? { category:r.q,town:r.town,...empty() };
   add(row,shown,opened);
   segments.set(key,row);
  }
 }
 return { totals, pending, segments:[...segments.values()].filter(row=>row.searches>=3).sort((a,b)=>b.noResults-a.noResults || b.searches-a.searches).slice(0,12) };
}

export function summarizeAcquisition(input: readonly Pick<DemandRow,'listing_id'|'visitor'|'q'|'town'|'created_at'>[]) {
 const seen=new Set<string>();
 const channels=new Map<string,{source:string;medium:string;campaign:string|null;sessions:number}>();
 for(const row of input) {
  if (!row.listing_id || !row.visitor || !SEARCH_TOKEN.test(row.listing_id.split(':').slice(0,2).join(':'))) continue;
  const source=allowMetricValue(row.q,ACQ_SOURCES);
  const medium=allowMetricValue(row.town,ACQ_MEDIA);
  if(!source||!medium) continue;
  const token=row.listing_id.split(':')[1];
  const campaign=allowMetricValue(row.listing_id.split(':')[2],ACQ_CAMPAIGNS);
  const key=`${row.visitor}\n${token}`;
  if(seen.has(key))continue;
  seen.add(key);
  const group=JSON.stringify([source,medium,campaign]);
  const curr=channels.get(group)??{source,medium,campaign,sessions:0};
  curr.sessions++;
  channels.set(group,curr);
 }
 return [...channels.values()].sort((a,b)=>b.sessions-a.sessions);
}
