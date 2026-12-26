'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db, requireSession, requireAdmin, notify, audit } from '@/lib/auth';
import { canManage } from '@/lib/team';
import { REVIEW_BUCKET } from '@/lib/review-media';
import { commentSpamReason } from '@/lib/public-comment-spam';
import { canTransition, guestCount, prDate, MAX_REVIEW_MEDIA_BYTES, REVIEW_MEDIA_TYPES, validMediaHeader, type WaitlistState } from '@/lib/community-rules';

const text = (f: FormData, key: string, max: number) => String(f.get(key) ?? '').trim().slice(0, max);
const businessURL = (id: string) => '/negocio/' + encodeURIComponent(id);
const collectionURL = '/perfil/colecciones';
const panelURL = '/panel/comunidad';
function feedback(path: string, code: string, anchor = ''): never {
  revalidatePath(path);
  redirect(path + '?comunidad=' + encodeURIComponent(code) + anchor);
}
async function listingContext(f: FormData) {
  const id = text(f, 'listing_id', 150);
  const path = businessURL(id);
  const se = await requireSession(path);
  const c = db();
  if (!c) feedback(path, 'db', '#comunidad');
  const { data: listing, error } = await c.from('listings').select('id,name,owner_id,status,category').eq('id', id).eq('status', 'approved').maybeSingle();
  if (error || !listing) feedback(path, 'db', '#comunidad');
  return { c, se, id, listing, path };
}
export async function askQuestion(f: FormData) {
  const { c, se, id, listing, path } = await listingContext(f);
  if (!listing.owner_id) feedback(path, 'sin-dueno', '#preguntas');
  const question = text(f, 'question', 500);
  if (question.length < 10 || await canManage(id, se)) feedback(path, 'pregunta-invalida', '#preguntas');
  const spam = commentSpamReason(question);
  if (spam) feedback(path, 'spam-' + spam, '#preguntas');
  const { data: recent, error: limitError } = await c.from('community_questions').select('listing_id,question')
    .eq('user_id', se.user.id).gte('created_at', new Date(Date.now() - 86_400_000).toISOString())
    .order('created_at', { ascending: false }).limit(8);
  if (limitError) feedback(path, 'db', '#preguntas');
  const duplicate = commentSpamReason(question, (recent ?? []).filter(row => row.listing_id === id).map(row => row.question));
  if (duplicate) feedback(path, 'spam-' + duplicate, '#preguntas');
  if ((recent?.length ?? 0) >= 8) feedback(path, 'spam-limite', '#preguntas');
  const { error } = await c.from('community_questions').insert({ listing_id: id, user_id: se.user.id, question });
  if (!error) await notify(listing.owner_id, 'Tienes una nueva pregunta en ' + listing.name, panelURL);
  revalidatePath(panelURL);
  feedback(path, error ? 'db' : 'pregunta', '#preguntas');
}
export async function answerQuestion(f: FormData) {
  const se = await requireSession(panelURL), c = db(), id = text(f, 'id', 100);
  if (!c) feedback(panelURL, 'db');
  const { data: question } = await c.from('community_questions').select('id,listing_id,user_id,state').eq('id', id).maybeSingle();
  if (!question || !(await canManage(question.listing_id, se))) feedback(panelURL, 'permiso');
  const answer = text(f, 'answer', 1000), hide = text(f, 'operation', 20) === 'hide';
  if (!hide && !answer) feedback(panelURL, 'invalido');
  const spam = !hide && commentSpamReason(answer);
  if (spam) feedback(panelURL, 'spam-' + spam);
  const { error } = await c.from('community_questions').update(hide ? { state: 'hidden' } : { state: 'published', answer, answered_at: new Date().toISOString() }).eq('id', id);
  if (!error && !hide) await notify(question.user_id, 'El negocio respondió tu pregunta', businessURL(question.listing_id) + '#preguntas');
  revalidatePath(businessURL(question.listing_id));
  feedback(panelURL, error ? 'db' : 'actualizado');
}
export async function voteHelpful(f: FormData) {
  const { c, se, id, path } = await listingContext(f);
  const reviewId = text(f, 'review_id', 100);
  const { data: review } = await c.from('reviews').select('id,user_id').eq('id', reviewId).eq('listing_id', id).eq('status', 'approved').maybeSingle();
  if (!review || review.user_id === se.user.id) feedback(path, 'invalido', '#resenas');
  const q = text(f, 'operation', 10) === 'remove'
    ? c.from('review_helpful').delete().eq('review_id', reviewId).eq('user_id', se.user.id)
    : c.from('review_helpful').upsert({ review_id: reviewId, user_id: se.user.id }, { onConflict: 'review_id,user_id', ignoreDuplicates: true });
  const { error } = await q;
  feedback(path, error ? 'db' : 'actualizado', '#resenas');
}
export async function saveToCollection(f: FormData) {
  const { c, se, id, path } = await listingContext(f);
  const existing = text(f, 'collection_id', 100);
  const name = text(f, 'name', 60);
  let collection: { id: string } | null = null;
  if (name) {
    const { count, error } = await c.from('place_collections').select('id', { count: 'exact', head: true }).eq('user_id', se.user.id);
    if (error || (count ?? 0) >= 50) feedback(path, 'limite', '#comunidad');
    const result = await c.from('place_collections').upsert({ user_id: se.user.id, name }, { onConflict: 'user_id,name', ignoreDuplicates: true }).select('id').maybeSingle();
    collection = result.data;
    if (!collection) collection = (await c.from('place_collections').select('id').eq('user_id', se.user.id).eq('name', name).maybeSingle()).data;
  } else if (existing) {
    collection = (await c.from('place_collections').select('id').eq('id', existing).eq('user_id', se.user.id).maybeSingle()).data;
  }
  if (!collection) feedback(path, 'invalido', '#comunidad');
  const { error } = await c.from('place_collection_items').upsert({ collection_id: collection.id, listing_id: id }, { onConflict: 'collection_id,listing_id', ignoreDuplicates: true });
  revalidatePath(collectionURL);
  feedback(path, error ? 'db' : 'guardado', '#comunidad');
}
export async function removeCollectionItem(f: FormData) {
  const se = await requireSession(collectionURL), c = db();
  if (!c) feedback(collectionURL, 'db');
  const id = text(f, 'collection_id', 100);
  const { data } = await c.from('place_collections').select('id').eq('id', id).eq('user_id', se.user.id).maybeSingle();
  if (!data) feedback(collectionURL, 'permiso');
  const { error } = await c.from('place_collection_items').delete().eq('collection_id', id).eq('listing_id', text(f, 'listing_id', 150));
  feedback(collectionURL, error ? 'db' : 'actualizado');
}
export async function deleteCollection(f: FormData) {
  const se = await requireSession(collectionURL), c = db();
  if (!c) feedback(collectionURL, 'db');
  const { error } = await c.from('place_collections').delete().eq('id', text(f, 'collection_id', 100)).eq('user_id', se.user.id);
  feedback(collectionURL, error ? 'db' : 'actualizado');
}
export async function logVisit(f: FormData) {
  const { c, se, id, path } = await listingContext(f);
  const { error } = await c.from('place_visits').upsert({ listing_id: id, user_id: se.user.id, visit_date: prDate() }, { onConflict: 'user_id,listing_id,visit_date', ignoreDuplicates: true });
  revalidatePath(collectionURL);
  feedback(path, error ? 'visita-error' : 'visita', '#check-in');
}
export async function deleteVisit(f: FormData) {
  const se = await requireSession(collectionURL), c = db();
  if (!c) feedback(collectionURL, 'db');
  const date = text(f, 'visit_date', 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) feedback(collectionURL, 'invalido');
  const { error } = await c.from('place_visits').delete().eq('listing_id', text(f, 'listing_id', 150)).eq('user_id', se.user.id).eq('visit_date', date);
  feedback(collectionURL, error ? 'db' : 'actualizado');
}
export async function setWaitlist(f: FormData) {
  const se = await requireSession(panelURL), c = db(), id = text(f, 'listing_id', 150);
  if (!c) feedback(panelURL, 'db');
  if (!(await canManage(id, se))) feedback(panelURL, 'permiso');
  const { data: l } = await c.from('listings').select('id,status,owner_id').eq('id', id).maybeSingle();
  if (!l || !l.owner_id || l.status !== 'approved') feedback(panelURL, 'invalido');
  const { error } = await c.from('waitlist_settings').upsert({ listing_id: id, enabled: text(f, 'enabled', 10) === 'true' });
  revalidatePath(businessURL(id));
  feedback(panelURL, error ? 'db' : 'actualizado');
}
export async function joinWaitlist(f: FormData) {
  const { c, se, id, listing, path } = await listingContext(f);
  const guests = guestCount(f.get('guests'));
  const { data: config } = await c.from('waitlist_settings').select('enabled').eq('listing_id', id).maybeSingle();
  if (!listing.owner_id || !config?.enabled || guests === null || await canManage(id, se)) feedback(path, 'invalido', '#espera');
  const { error } = await c.from('waitlist_entries').insert({ listing_id: id, user_id: se.user.id, guests, display_name: se.name.slice(0,80) || 'Cliente' });
  if (!error) await notify(listing.owner_id, 'Un cliente se unió a la lista de espera de ' + listing.name, panelURL);
  revalidatePath(panelURL);
  feedback(path, error?.code === '23505' ? 'turno-existe' : error ? 'db' : 'turno', '#espera');
}
export async function cancelWaitlist(f: FormData) {
  const { c, se, id, path } = await listingContext(f);
  const { error } = await c.from('waitlist_entries').update({ state: 'cancelled' }).eq('listing_id', id).eq('id', text(f, 'id', 100)).eq('user_id', se.user.id).in('state', ['waiting','ready']);
  revalidatePath(panelURL);
  feedback(path, error ? 'db' : 'actualizado', '#espera');
}
export async function manageWaitlist(f: FormData) {
  const se = await requireSession(panelURL), c = db();
  if (!c) feedback(panelURL, 'db');
  const id = text(f, 'id', 100), target = text(f, 'state', 20);
  const { data: item } = await c.from('waitlist_entries').select('id,listing_id,user_id,state').eq('id', id).maybeSingle();
  if (!item || !(await canManage(item.listing_id, se))) feedback(panelURL, 'permiso');
  if (!canTransition(item.state as WaitlistState, target)) feedback(panelURL, 'invalido');
  const { data, error } = await c.from('waitlist_entries').update({ state: target }).eq('id', id).eq('state', item.state).select('id').maybeSingle();
  if (!error && data && target === 'ready') await notify(item.user_id, '¡Tu turno está listo! Visita el negocio para que te atiendan.', businessURL(item.listing_id) + '#espera');
  revalidatePath(businessURL(item.listing_id));
  feedback(panelURL, error || !data ? 'db' : 'actualizado');
}
const socialPath = '/perfil/comunidad';
export async function savePublicProfile(f: FormData) {
  const se = await requireSession(socialPath), c = db();
  if (!c) feedback(socialPath,'db');
  const alias=text(f,'alias',60), bio=text(f,'bio',300), enabled=text(f,'enabled',10)==='yes';
  if (alias.length<2) feedback(socialPath,'invalido');
  const { data,error } = await c.from('community_profiles').upsert({user_id:se.user.id,alias,bio,enabled},{onConflict:'user_id'}).select('id').maybeSingle();
  if (error || !data) feedback(socialPath,'db');
  if (!enabled) await c.from('community_follows').delete().eq('profile_id',data.id);
  revalidatePath('/comunidad/'+data.id);
  revalidatePath('/negocio/[id]','page');
  feedback(socialPath,'actualizado');
}
export async function followProfile(f: FormData) {
  const id=text(f,'profile_id',100), path='/comunidad/'+encodeURIComponent(id);
  const se=await requireSession(path), c=db();
  if (!c) feedback(path,'db');
  const {data:profile} = await c.from('community_profiles').select('id,user_id,enabled').eq('id',id).eq('enabled',true).maybeSingle();
  if (!profile || profile.user_id===se.user.id) feedback(path,'invalido');
  const {data:account}=await c.from('profiles').select('banned').eq('id',profile.user_id).maybeSingle();
  if (!account || account.banned) feedback(path,'invalido');
  const remove=text(f,'operation',10)==='remove';
  const {error}=await (remove ? c.from('community_follows').delete().eq('follower_id',se.user.id).eq('profile_id',id) : c.from('community_follows').upsert({follower_id:se.user.id,profile_id:id},{onConflict:'follower_id,profile_id',ignoreDuplicates:true}));
  revalidatePath(socialPath);
  feedback(path,error?'db':'actualizado');
}
export async function reportCommunityContent(f: FormData) {
  const {c,se,id,path}=await listingContext(f);
  const kind=text(f,'kind',20), ref=text(f,'ref',100), reason=text(f,'reason',60);
  if (!['review','question'].includes(kind) || !['Información personal','Contenido ofensivo','Fraude o spam','Otro'].includes(reason)) feedback(path,'invalido','#comunidad');
  const q=kind==='review'?c.from('reviews').select('id').eq('status','approved'):c.from('community_questions').select('id').eq('state','published');
  const {data}=await q.eq('id',ref).eq('listing_id',id).maybeSingle();
  if (!data) feedback(path,'invalido','#comunidad');
  const {count,error:checkError}=await c.from('reports').select('id',{count:'exact',head:true}).eq('kind',kind).eq('ref',ref).eq('user_id',se.user.id).eq('status','open');
  if (checkError) feedback(path,'db','#comunidad');
  if (count) feedback(path,'reporte','#comunidad');
  const {count:recent,error:recentError}=await c.from('reports').select('id',{count:'exact',head:true}).eq('user_id',se.user.id).gte('created_at',new Date(Date.now()-86400000).toISOString());
  if (recentError || (recent??0)>=10) feedback(path,'limite','#comunidad');
  const {error}=await c.from('reports').insert({kind,ref,user_id:se.user.id,reason,details:text(f,'details',600)||null});
  revalidatePath('/admin');
  feedback(path,error?'db':'reporte','#comunidad');
}

export async function moderateCommunityReport(f: FormData) {
  const se=await requireAdmin('/admin?tab=reportes'), c=db();
  if(!c) return;
  const {data:r}=await c.from('reports').select('id,kind,ref,status').eq('id',text(f,'id',100)).eq('status','open').maybeSingle();
  if(!r || !['review','question'].includes(r.kind)) return;
  const result = r.kind==='review' ? await c.from('reviews').update({status:'hidden'}).eq('id',r.ref).select('listing_id').maybeSingle() : await c.from('community_questions').update({state:'hidden'}).eq('id',r.ref).select('listing_id').maybeSingle();
  if(result.error || !result.data) return;
  await c.from('reports').update({status:'resolved'}).eq('id',r.id);
  await audit(se.user.email,'community.hide',r.ref);
  revalidatePath(businessURL(result.data.listing_id));
  revalidatePath('/comunidad/[id]','page');
  revalidatePath('/admin');
}
export async function addReviewMedia(f:FormData) {
  const {c,se,id,path}=await listingContext(f);
  const {data:r}=await c.from('reviews').select('id,status').eq('listing_id',id).eq('user_id',se.user.id).eq('status','approved').maybeSingle();
  if(!r)feedback(path,'invalido','#resenas');
  if(text(f,'consent',10)!=='yes')feedback(path,'invalido','#resenas');
  const media=f.get('media');
  if(!media || typeof media==='string' || media.size<12 || media.size>MAX_REVIEW_MEDIA_BYTES || !REVIEW_MEDIA_TYPES[media.type])feedback(path,'archivo','#resenas');
  if(!validMediaHeader(media.type,new Uint8Array(await media.slice(0,12).arrayBuffer())))feedback(path,'archivo','#resenas');
  const {data:existing,error:lookupError}=await c.from('review_media').select('id').eq('review_id',r.id).maybeSingle();
  if(lookupError || existing)feedback(path,lookupError?'db':'archivo-existe','#resenas');
  const objectPath=r.id+'/'+crypto.randomUUID()+'.'+REVIEW_MEDIA_TYPES[media.type];
  const {error:uploadError}=await c.storage.from(REVIEW_BUCKET).upload(objectPath,media,{contentType:media.type,upsert:false});
  if(uploadError)feedback(path,'db','#resenas');
  const {error}=await c.from('review_media').insert({review_id:r.id,object_path:objectPath,mime_type:media.type});
  if(error)await c.storage.from(REVIEW_BUCKET).remove([objectPath]);
  revalidatePath('/admin');
  feedback(path,error?'db':'archivo-pendiente','#resenas');
}
export async function removeReviewMedia(f:FormData) {
  const {c,se,id,path}=await listingContext(f);
  const {data:r}=await c.from('reviews').select('id').eq('listing_id',id).eq('user_id',se.user.id).maybeSingle();
  if(!r)feedback(path,'permiso','#resenas');
  const {data:media}=await c.from('review_media').select('id,object_path').eq('review_id',r.id).maybeSingle();
  if(!media)feedback(path,'invalido','#resenas');
  const {error:hideError}=await c.from('review_media').update({state:'hidden'}).eq('id',media.id);
  if(hideError)feedback(path,'db','#resenas');
  const {error:removeError}=await c.storage.from(REVIEW_BUCKET).remove([media.object_path]);
  if(removeError)feedback(path,'db','#resenas');
  const {error}=await c.from('review_media').delete().eq('id',media.id);
  feedback(path,error?'db':'actualizado','#resenas');
}
export async function moderateReviewMedia(f:FormData) {
  const se=await requireAdmin('/admin?tab=resenas'),c=db();
  if(!c)return;
  const id=text(f,'id',100), operation=text(f,'operation',20);
  if(!['approve','hide','delete'].includes(operation))return;
  const {data:m}=await c.from('review_media').select('id,object_path,review_id').eq('id',id).maybeSingle();
  if(!m)return;
  const {data:r}=await c.from('reviews').select('listing_id,status').eq('id',m.review_id).maybeSingle();
  if(!r || (operation==='approve' && r.status!=='approved'))return;
  const {error}=await c.from('review_media').update({state:operation==='approve'?'approved':'hidden'}).eq('id',id);
  if(error)return;
  if(operation==='delete') {
    const {error:removeError}=await c.storage.from(REVIEW_BUCKET).remove([m.object_path]);
    if(!removeError)await c.from('review_media').delete().eq('id',id);
  }
  await audit(se.user.email,'review.media.'+operation,id);
  revalidatePath(businessURL(r.listing_id));
  revalidatePath('/admin');
}
