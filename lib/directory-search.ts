// Accent-insensitive local search, no user string is interpolated into PostgREST syntax.
export type Searchable = {name:string;type:string;category:string;town:string;address:string;about?:string};
export function normalizeSearch(value:unknown):string {
  return String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
}
export function searchDirectory<T extends Searchable>(list:T[],query?:string,town?:string):T[]{
  const q=normalizeSearch(query).slice(0,200), place=normalizeSearch(town);
  const words=q.split(' ').filter(Boolean);
  return list.map((l,i)=>{
    const name=normalizeSearch(l.name), kind=normalizeSearch(l.type+' '+l.category),where=normalizeSearch(l.town+' '+l.address),about=normalizeSearch(l.about);
    const text=name+' '+kind+' '+where+' '+about;
    const matches=(!place||normalizeSearch(l.town).includes(place))&&words.every(w=>text.includes(w));
    const score=!q?0:(name===q?1000:name.startsWith(q)?200:name.includes(q)?100:0)+words.reduce((n,w)=>n+(name.includes(w)?10:kind.includes(w)?7:where.includes(w)?4:1),0);
    return {l,i,matches,score};
  }).filter(x=>x.matches).sort((a,b)=>b.score-a.score||a.i-b.i).map(x=>x.l);
}
