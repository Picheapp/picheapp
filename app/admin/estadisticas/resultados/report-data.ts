import type { db } from '@/lib/auth';
import { adPlacementTotals, cohortRetention, datePR, type AdCounters, type OutcomeReport, type VisitEvidence } from '@/lib/admin-outcomes';
import { ACTION_KINDS } from '@/lib/stats';
type D = NonNullable<ReturnType<typeof db>>;

async function bounded<T>(query: (from:number,to:number)=>PromiseLike<{data:T[]|null;error:unknown}>,limit:number) {
 const rows:T[]=[];
 for(let from=0;from<limit;from+=500) {
  const {data,error}=await query(from,from+499);
  if(error||!data)return null;
  rows.push(...data);
  if(data.length<500)return rows;
 }
 return null; // No muestra una cifra incompleta.
}

export async function outcomeReport(c:D|null, days:number, now=new Date()):Promise<OutcomeReport> {
 if(!c)return {counts:{},retention:null,ads:null};
 const previousDay = new Date(+now - (days-1)*86400000);
 const since = datePR(previousDay)+'T00:00:00-04:00';
 const end=now.toISOString();
 const today=datePR(now);
 const cohortSince=datePR(new Date(+now-60*86400000))+'T00:00:00-04:00';
 const tally=async (query:PromiseLike<{count:number|null;error:unknown}>)=>{
  const r=await query;
  return r.error?null:r.count;
 };
 const count=(table:string)=>c.from(table).select('id',{count:'exact',head:true});
 const during=(table:string,column='created_at')=>count(table).gte(column,since).lte(column,end);
 const outcomeRows={
  requests:during('bookings'),
  confirmed:during('bookings').eq('status','confirmed'),
  freeConfirmed:during('bookings').eq('status','confirmed').eq('amount',0),
  pricedConfirmed:during('bookings').eq('status','confirmed').gt('amount',0),
  unpricedConfirmed:during('bookings').eq('status','confirmed').is('amount',null),
  checkins:during('bookings').eq('status','confirmed').eq('checked_in',true),
  paidPayments:during('payments').eq('kind','booking').eq('status','paid'),
  tasks:during('tasks'),
  assigned:during('tasks').in('status',['assigned','done']),
  done:during('tasks').eq('status','done'),
  freeClaimed:during('coupon_claims'),
  freeRedeemed:during('coupon_claims','redeemed_at'),
  paidCreated:during('deal_vouchers'),
  paidConfirmed:during('deal_vouchers').in('status',['paid','redeemed']),
  paidRedeemed:during('deal_vouchers','redeemed_at').eq('status','redeemed'),
  searches:during('pichea_events').eq('kind','query'),
  views:during('pichea_events').eq('kind','view'),
  actions:during('pichea_events').in('kind',[...ACTION_KINDS]),
 };
 const [countEntries,visits,ads]=await Promise.all([
  Promise.all(Object.entries(outcomeRows).map(async ([key,query])=>[key,await tally(query)] as const)),
  bounded<VisitEvidence>((from,to)=>c.from('pichea_events').select('visitor,created_at').eq('kind','visit').not('visitor','is',null)
   .gte('created_at',cohortSince).lt('created_at',today+'T00:00:00-04:00').order('id').range(from,to),10000),
  bounded<AdCounters>((from,to)=>c.from('ad_campaigns').select('placement,format,views,clicks').in('status',['active','ended'])
   .order('id').range(from,to),2000),
 ]);
 return {counts:Object.fromEntries(countEntries),retention:visits?cohortRetention(visits,today):null,ads:ads?adPlacementTotals(ads):null};
}
