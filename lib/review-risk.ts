export type RiskReview={id:string;listing_id:string;user_id:string|null;body:string|null;rating:number;created_at:string;status:string};
export function reviewSignals(rows:RiskReview[]):{review:RiskReview;signals:string[]}[]{
 const normalized=(s:string|null)=>(s||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const texts=new Map<string,Set<string>>(),authors=new Map<string,RiskReview[]>(),listings=new Map<string,RiskReview[]>();
 for(const r of rows){const t=normalized(r.body);if(t.length>=30){const a=texts.get(t)||new Set();a.add(r.user_id||r.id);texts.set(t,a);}
 if(r.user_id){const a=authors.get(r.user_id)||[];a.push(r);authors.set(r.user_id,a);}const l=listings.get(r.listing_id)||[];l.push(r);listings.set(r.listing_id,l);}
 const near=(a:RiskReview,b:RiskReview)=>Math.abs(Date.parse(a.created_at)-Date.parse(b.created_at))<=86400000;
 return rows.flatMap(review=>{
 const signals:string[]=[],t=normalized(review.body);
 if(t.length>=30&&(texts.get(t)?.size||0)>=2)signals.push('Texto repetido entre cuentas');
 if(review.user_id&&(authors.get(review.user_id)||[]).filter(r=>near(r,review)).length>=6)signals.push('Volumen elevado de una cuenta en 24 h');
 const ls=(listings.get(review.listing_id)||[]).filter(r=>near(r,review));
 if(ls.length>=8&&ls.filter(r=>r.rating===review.rating).length/ls.length>=.9)signals.push('Concentración de calificaciones en 24 h');
 return signals.length?[{review,signals}]:[];
 });
}
