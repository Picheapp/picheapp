type Candidate = {id:string;name:string;town?:string|null;photo_url?:string|null;status?:string;plan?:string;featured?:boolean};

export function isHomePhoto(url?:string|null):boolean {
  if(!url || url!==url.trim() || /(?:^|[\/_.-])(?:placeholder|no[-_]?image|default[-_]?image)(?:[\/_.-]|$)/i.test(url.split('?')[0])) return false;
  if(/^\/(?!\/)/.test(url)) return true;
  try { return ['http:','https:'].includes(new URL(url).protocol); } catch { return false; }
}

const nameKey=(name:string)=>name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\(.*?\)|[^a-z0-9|]/g,'');
const brandKey=(name:string)=>name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(Boolean).slice(0,2).join(' ');

/** Keep only individually photographed public listings; reject generic reused media across unrelated businesses. */
export function homePhotoListings<T extends Candidate>(list:readonly T[]):T[]{
  const eligible=list.filter(l=>(!l.status||l.status==='approved')&&isHomePhoto(l.photo_url));
  const brands=new Map<string,Set<string>>();
  for(const l of eligible){
    const url=l.photo_url!.split('?')[0]; const set=brands.get(url)??new Set<string>();
    set.add(brandKey(l.name)); brands.set(url,set);
  }
  const seenIds=new Set<string>(),seenNames=new Set<string>();
  return eligible.filter(l=>{
    const key=nameKey(l.name+'|'+(l.town??''));
    if(seenIds.has(l.id)||seenNames.has(key)||(brands.get(l.photo_url!.split('?')[0])?.size??0)>1) return false;
    seenIds.add(l.id);seenNames.add(key);return true;
  });
}

export function homeRecommendationPriority(item:Candidate):number{
  return item.plan&&item.plan!=='free'?0:item.featured?1:2;
}

/** Shuffle before slicing; stable priority keeps paid recommendation placement intact. */
export function rotateHomeListings<T extends Candidate>(list:readonly T[], limit:number, random=Math.random, priority:(item:T)=>number=()=>0):T[]{
  const result=homePhotoListings(list);
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result.sort((a,b)=>priority(a)-priority(b)).slice(0,Math.max(0,limit));
}

/** Only the public fields the home card renders; no owner, contacts, gallery, services or private fields in the candidate payload. */
export function homeCardData<T extends Candidate & {type:string;category:string;town:string;bg:string;verified?:boolean;features?:string[]}>(l:T) {
  return { id:l.id,name:l.name,type:l.type,category:l.category,town:l.town,bg:l.bg,about:'',address:'',photo_url:l.photo_url,verified:l.verified,features:l.features,plan:l.plan,featured:l.featured };
}
