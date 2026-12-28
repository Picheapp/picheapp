'use server';
import { db, requireSession, requireAdmin, audit } from '@/lib/auth';
import { merchant, done, formText as t, int, uid, isCustomer, CRM_STAGES } from '@/lib/operations';

export async function saveTable(fd:FormData){
 const {c,id}=await merchant(fd,'/panel/mesas'), path='/panel/mesas?negocio='+encodeURIComponent(id);
 const table=t(fd,'table_id'),label=t(fd,'label',30),zone=t(fd,'zone',40)||'Salón',seats=int(fd,'seats',1,20),x=int(fd,'x',1,8),y=int(fd,'y',1,8),shape=t(fd,'shape');
 if(!label||!seats||!x||!y||!['round','rect'].includes(shape))done(path,false);
 const payload={listing_id:id,label,zone,seats,x,y,shape};
 const r=table ? await c.from('floor_tables').update(payload).eq('listing_id',id).eq('id',table).neq('state','occupied').select('id').maybeSingle() : await c.from('floor_tables').insert(payload).select('id').single();
 done(path,Boolean(r.data&&!r.error));
}
export async function changeTable(fd:FormData){
 const {c,id}=await merchant(fd,'/panel/mesas'),path='/panel/mesas?negocio='+encodeURIComponent(id),table=t(fd,'table_id'),state=t(fd,'state');
 if(!uid(table))done(path,false);
 if(state==='delete'){const r=await c.from('floor_tables').delete().eq('listing_id',id).eq('id',table).eq('state','available').select('id').maybeSingle();done(path,!!r.data&&!r.error);}
 const raw=t(fd,'party'),[source,ref]=raw.split(':');
 const r=await c.rpc('floor_transition',{p_listing:id,p_table:table,p_state:state,p_source:source||'walkin',p_ref:uid(ref||'')?ref:null,p_guests:int(fd,'guests',1,20)||1});
 done(path,r.data===true&&!r.error);
}
export async function saveCRM(fd:FormData){
 const {c,id}=await merchant(fd,'/panel/clientes'),path='/panel/clientes?negocio='+encodeURIComponent(id),user=t(fd,'user_id'),stage=t(fd,'stage'),follow=t(fd,'follow_up',10);
 if(!Object.hasOwn(CRM_STAGES,stage)||!await isCustomer(c,id,user)|| (follow&&!/^\d{4}-\d{2}-\d{2}$/.test(follow)))done(path,false);
 const r=await c.from('crm_contacts').upsert({listing_id:id,user_id:user,stage,notes:t(fd,'notes',1500),follow_up:follow||null,updated_at:new Date().toISOString()});
 done(path,!r.error);
}
/** Kanban: cambia la etapa y, si se escogió, la fecha de seguimiento. Lo demás se queda como estaba. */
export async function moveCRM(listing:string,user:string,stage:string,follow?:string):Promise<boolean>{
 const fd=new FormData();fd.set('listing_id',String(listing));
 const {c,id}=await merchant(fd,'/panel/clientes');
 if(!Object.hasOwn(CRM_STAGES,String(stage))||(follow!==undefined&&!/^\d{4}-\d{2}-\d{2}$/.test(String(follow)))||!await isCustomer(c,id,String(user)))return false;
 const r=await c.from('crm_contacts').upsert({listing_id:id,user_id:user,stage,...(follow!==undefined?{follow_up:follow}:{}),updated_at:new Date().toISOString()});
 return !r.error;
}
export async function consentCRM(fd:FormData){
 const path='/perfil/contacto',s=await requireSession(path),c=db(),id=t(fd,'listing_id',200);
 if(!c||!id)done(path,false);
 if(t(fd,'operation')==='remove'){const r=await c.from('crm_consents').delete().eq('listing_id',id).eq('user_id',s.user.id);done(path,!r.error);}
 const phone=t(fd,'phone',25).replace(/[ ()-]/g,'');
 if(t(fd,'consent')!=='yes'||!/^\+[1-9][0-9]{7,14}$/.test(phone)||!await isCustomer(c,id,s.user.id))done(path,false);
 const r=await c.from('crm_consents').upsert({listing_id:id,user_id:s.user.id,phone,created_at:new Date().toISOString()});
 done(path,!r.error);
}
export async function postExperience(fd:FormData){
 const path='/comunidad',s=await requireSession(path),c=db(),body=t(fd,'body',1000),id=t(fd,'listing_id',200);
 if(!c||body.length<10)done(path,false);
 const {data:p}=await c.from('community_profiles').select('id').eq('user_id',s.user.id).eq('enabled',true).maybeSingle();
 if(!p)done(path,false);
 if(id){const {data:l}=await c.from('listings').select('id').eq('id',id).eq('status','approved').maybeSingle();if(!l)done(path,false);}
 const count=await c.from('community_posts').select('id',{count:'exact',head:true}).eq('profile_id',p.id).gte('created_at',new Date(Date.now()-86400000).toISOString());
 if(count.error||(count.count||0)>=5)done(path,false);
 const r=await c.from('community_posts').insert({profile_id:p.id,body,listing_id:id||null});done(path,!r.error);
}
export async function interactPost(fd:FormData){
 const path='/comunidad',s=await requireSession(path),c=db(),id=t(fd,'post_id'),op=t(fd,'operation');
 if(!c||!uid(id))done(path,false);
 const {data:p}=await c.from('community_posts').select('id,state,community_profiles!inner(user_id,enabled)').eq('id',id).maybeSingle();
 if(!p)done(path,false);
 const author=p.community_profiles as unknown as {user_id:string;enabled:boolean};
 if(op==='delete'&&author.user_id===s.user.id){const r=await c.from('community_posts').delete().eq('id',id);done(path,!r.error);}
 const {data:account}=await c.from('profiles').select('banned').eq('id',author.user_id).maybeSingle();
 if(p.state!=='published'||!author.enabled||!account||account.banned)done(path,false);
 if(op==='like'){const r=await c.from('community_post_likes').upsert({post_id:id,user_id:s.user.id},{ignoreDuplicates:true});done(path,!r.error);}
 if(op==='unlike'){const r=await c.from('community_post_likes').delete().eq('post_id',id).eq('user_id',s.user.id);done(path,!r.error);}
 if(op==='report'){const reason=t(fd,'reason',400);if(reason.length<3)done(path,false);const r=await c.from('community_post_reports').upsert({post_id:id,user_id:s.user.id,reason});done(path,!r.error);}
 done(path,false);
}
export async function applyElite(){
 const path='/comunidad',s=await requireSession(path),c=db();
 if(!c)done(path,false);
 const {data:p}=await c.from('community_profiles').select('id').eq('user_id',s.user.id).eq('enabled',true).maybeSingle();
 if(!p)done(path,false);
 const [b,r]=await Promise.all([c.from('bookings').select('listing_id').eq('user_id',s.user.id).eq('status','confirmed').eq('checked_in',true),c.from('reviews').select('listing_id').eq('user_id',s.user.id).eq('status','approved')]);
 if(b.error||r.error||new Set([...(b.data||[]),...(r.data||[])].map(x=>x.listing_id)).size<3)done(path,false);
 const row=await c.from('elite_members').insert({profile_id:p.id});done(path,!row.error);
}
export async function moderateOperations(fd:FormData){
 const path='/admin/comunidad',s=await requireAdmin(path),c=db(),id=t(fd,'id'),kind=t(fd,'kind'),state=t(fd,'state');if(!c||!uid(id))done(path,false);
 const r=kind==='post'&&['published','hidden'].includes(state)?await c.from('community_posts').update({state}).eq('id',id).select('id').maybeSingle():
 kind==='elite'&&['approved','rejected','revoked'].includes(state)?await c.from('elite_members').update({state,updated_at:new Date().toISOString()}).eq('profile_id',id).select('profile_id').maybeSingle():null;
 if(r?.data)await audit(s.user.email,'community_'+kind+'_'+state,id);
 done(path,!!r?.data&&!r.error);
}
export async function claimCredits(){
 const path='/recompensas',s=await requireSession(path),c=db();if(!c)done(path,false);
 const r=await c.rpc('claim_reward_credits',{p_user:s.user.id});done(path,!r.error);
}
export async function redeemOffer(fd:FormData){
 const path='/recompensas',s=await requireSession(path),c=db(),id=t(fd,'offer_id');if(!c||!uid(id))done(path,false);
 const r=await c.rpc('redeem_reward',{p_user:s.user.id,p_offer:id});done(path,!!r.data&&!r.error);
}
export async function saveReward(fd:FormData){
 const {c,id}=await merchant(fd,'/panel/recompensas'),path='/panel/recompensas?negocio='+encodeURIComponent(id);
 const offer=t(fd,'offer_id'),op=t(fd,'operation');
 if(offer&&['pause','activate'].includes(op)){const r=await c.from('reward_offers').update({active:op==='activate'}).eq('id',offer).eq('listing_id',id).select('id').maybeSingle();done(path,!!r.data&&!r.error);}
 const title=t(fd,'title',80),details=t(fd,'details',500),cost=int(fd,'cost',1,100),stock=int(fd,'stock',1,10000);
 if(title.length<3||details.length<3||!cost||!stock)done(path,false);
 const r=await c.from('reward_offers').insert({listing_id:id,title,details,cost,stock});done(path,!r.error);
}
export async function useReward(fd:FormData){
 const {c,id}=await merchant(fd,'/panel/recompensas'),path='/panel/recompensas?negocio='+encodeURIComponent(id),code=t(fd,'code').toLowerCase();
 if(!uid(code))done(path,false);
 const r=await c.from('reward_redemptions').update({state:'used',used_at:new Date().toISOString()}).eq('listing_id',id).eq('id',code).eq('state','issued').select('id').maybeSingle();done(path,!!r.data&&!r.error);
}
export async function managePortfolio(fd:FormData){
 const {c,id}=await merchant(fd,'/panel/portafolio'),path='/panel/portafolio?negocio='+encodeURIComponent(id),item=t(fd,'item_id');
 if(t(fd,'operation')==='remove'&&uid(item)){const r=await c.from('listing_portfolio').delete().eq('id',item).eq('listing_id',id).select('id').maybeSingle();done(path,!!r.data&&!r.error);}
 const title=t(fd,'title',80),category=t(fd,'category',40),description=t(fd,'description',600),photo=t(fd,'photo_url',1500);
 const {data:l}=await c.from('listings').select('photo_url,gallery').eq('id',id).maybeSingle();
 if(!l||title.length<3||!category||!photo.startsWith('https://')||![l.photo_url,...(l.gallery||[])].includes(photo))done(path,false);
 const count=await c.from('listing_portfolio').select('id',{count:'exact',head:true}).eq('listing_id',id);
 if(count.error||(count.count||0)>=30)done(path,false);
 const r=await c.from('listing_portfolio').insert({listing_id:id,title,category,description,photo_url:photo});done(path,!r.error);
}
