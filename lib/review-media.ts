import 'server-only';
import { db } from '@/lib/auth';

export const REVIEW_BUCKET='pichea-review-media';
export type MediaItem={id:string;review_id:string;object_path:string;mime_type:string;state:string;url?:string};
export async function signedReviewMedia(rows:MediaItem[]) {
  const c=db();
  if(!c)return [];
  return Promise.all(rows.map(async row=>{
    const {data}=await c.storage.from(REVIEW_BUCKET).createSignedUrl(row.object_path,300);
    return {...row,url:data?.signedUrl};
  }));
}
export async function getReviewMedia(reviewIds:string[], ownIds:string[]) {
  const c=db();
  if(!c || !reviewIds.length)return {};
  const {data,error}=await c.from('review_media').select('id,review_id,object_path,mime_type,state').in('review_id',reviewIds);
  if(error)return {};
  const allowed=(data||[]).filter(r=>r.state==='approved'||ownIds.includes(r.review_id));
  const rows=await signedReviewMedia(allowed.filter(r=>r.state==='approved'));
  const privateRows=allowed.filter(r=>r.state!=='approved');
  return Object.fromEntries([...rows,...privateRows].map(r=>[r.review_id,{id:r.id,mime_type:r.mime_type,state:r.state,url:'url' in r?r.url:undefined}]));
}
