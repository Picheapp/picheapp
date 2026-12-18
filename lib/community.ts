import 'server-only';
import { db, getSession } from '@/lib/auth';
import { prDate, type WaitlistState } from './community-rules';

export type Question = { id: string; question: string; answer: string | null; created_at: string; state: string };
export type QueueEntry = { id: string; state: WaitlistState; guests: number; created_at: string };
export type ReviewSignal = { verified: boolean; count: number; voted: boolean; own: boolean };
export type CommunityData = {
  signedIn: boolean; ready: boolean; collections: { id: string; name: string }[];
  visited: boolean; questions: Question[]; pending: Question[];
  waitlistEnabled: boolean; turn: QueueEntry | null;
};
export async function getCommunity(listingId: string): Promise<CommunityData> {
  const c = db(), se = await getSession();
  const signedIn = Boolean(se && !se.profile.banned);
  const empty: CommunityData = { signedIn, ready: false, collections: [], visited: false, questions: [], pending: [], waitlistEnabled: false, turn: null };
  if (!c) return empty;
  const uid = signedIn ? se!.user.id : null;
  const [q, cfg, col, visit, pending, turn] = await Promise.all([
    c.from('community_questions').select('id,question,answer,created_at,state').eq('listing_id', listingId).eq('state','published').order('created_at',{ascending:false}).limit(20),
    c.from('waitlist_settings').select('enabled').eq('listing_id', listingId).maybeSingle(),
    uid ? c.from('place_collections').select('id,name').eq('user_id', uid).order('name').limit(50) : Promise.resolve({data: []}),
    uid ? c.from('place_visits').select('listing_id').eq('user_id', uid).eq('listing_id',listingId).eq('visit_date',prDate()).maybeSingle() : Promise.resolve({data: null}),
    uid ? c.from('community_questions').select('id,question,answer,created_at,state').eq('listing_id', listingId).eq('user_id',uid).eq('state','pending').order('created_at',{ascending:false}).limit(8) : Promise.resolve({data: []}),
    uid ? c.from('waitlist_entries').select('id,state,guests,created_at').eq('listing_id',listingId).eq('user_id',uid).in('state',['waiting','ready']).maybeSingle() : Promise.resolve({data: null}),
  ]);
  if (q.error || cfg.error || ('error' in col && col.error) || ('error' in visit && visit.error) || ('error' in pending && pending.error) || ('error' in turn && turn.error)) return empty;
  return {signedIn, ready:true, collections: col.data || [], visited: Boolean(visit.data), questions:(q.data || []) as Question[], pending:(pending.data || []) as Question[], waitlistEnabled:Boolean(cfg.data?.enabled), turn: turn.data as QueueEntry | null};
}
export async function reviewSignals(listingId: string, reviews: {id:string; user_id:string; created_at:string}[]): Promise<Record<string, ReviewSignal>> {
  const c = db();
  if (!c || !reviews.length) return {};
  const se = await getSession();
  const uid = se && !se.profile.banned ? se.user.id : null;
  const ids=reviews.map(r=>r.id);
  const [bookings, counts, ownVotes] = await Promise.all([
    c.from('bookings').select('user_id,date').eq('listing_id',listingId).eq('checked_in',true).eq('status','confirmed').in('user_id',reviews.map(r=>r.user_id)).limit(1000),
    c.from('review_helpful_counts').select('review_id,votes').in('review_id',ids),
    uid ? c.from('review_helpful').select('review_id').eq('user_id',uid).in('review_id',ids) : Promise.resolve({data:[]}),
  ]);
  const byId = new Map((counts.data || []).map(c=>[c.review_id,Number(c.votes)]));
  const voted = new Set((ownVotes.data||[]).map(v=>v.review_id));
  return Object.fromEntries(reviews.map(r=>{
    return [r.id,{verified:Boolean(bookings.data?.some(b=>b.user_id===r.user_id && b.date <= prDate(new Date(r.created_at)))),count:byId.get(r.id) ?? 0,voted:voted.has(r.id),own:uid===r.user_id}];
  }));
}

export async function publicAuthors(userIds: string[]): Promise<Record<string,{id:string;alias:string}>> {
  const c=db();
  if(!c || !userIds.length) return {};
  const [profiles,accounts]=await Promise.all([
    c.from('community_profiles').select('id,user_id,alias').eq('enabled',true).in('user_id',userIds),
    c.from('profiles').select('id').eq('banned',false).in('id',userIds),
  ]);
  const active=new Set((accounts.data||[]).map(a=>a.id));
  return Object.fromEntries((profiles.data||[]).filter(p=>active.has(p.user_id)).map(p=>[p.user_id,{id:p.id,alias:p.alias}]));
}
