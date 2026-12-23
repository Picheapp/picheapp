const limits = { name:120, phone:30, address:200, hours:300, website:200 } as const;
export type Field = keyof typeof limits;
export type RefreshRow = { id:string; status:string; town:string | null } & Record<Field,string | null>;
export type Change = { field:Field; before:string | null; after:string };
export type Facts = { nombre?:string|null; telefono?:string|null; direccion?:string|null; horario?:string|null; sitio_web?:string|null; pueblo?:string|null; municipalityVerified:boolean };
const norm = (x?:string|null) => (x || '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const digits = (x?:string|null) => (x || '').replace(/\D/g,'').replace(/^1(?=\d{10}$)/,'');
const clean = (x:unknown,n:number) => typeof x === 'string' ? x.trim().replace(/[\u0000-\u001F\u007F]/g,' ').slice(0,n) : '';
export function searchText(x:unknown) {
  return clean(x,100).replace(/[^\p{L}\p{N}\s'-]+/gu,' ').replace(/\s+/g,' ').trim();
}
export function sourceLink(value?:string|null) {
  const raw=clean(value,700);
  if (!raw) return null;
  try {
    const u = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (!['http:','https:'].includes(u.protocol) || u.port || u.username || u.password ||
        !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(u.hostname) ||
        /(^|\.)(?:google\.[a-z.]+|googleapis\.com|googleusercontent\.com|goo\.gl|g\.page|facebook\.com|fb\.com|instagram\.com|tiktok\.com|x\.com|twitter\.com|linkedin\.com|youtube\.com|yelp\.[a-z.]+|tripadvisor\.[a-z.]+|linktr\.ee|bit\.ly)$/i.test(u.hostname)) return null;
    u.protocol='https:'; u.hash=''; u.search='';
    return u;
  } catch { return null; }
}
const host = (u:URL) => u.hostname.replace(/^www\./,'');
export function sameSource(a:URL,b:URL) { return host(a) === host(b); }
export function compareListing(row:RefreshRow,f:Facts): Change[] {
  const official=sourceLink(f.sitio_web), prior=sourceLink(row.website);
  if (!official || !f.municipalityVerified || !norm(row.town) || norm(f.pueblo)!==norm(row.town)) return [];
  if (prior && !sameSource(official,prior)) return [];
  const name=norm(f.nombre), self=norm(row.name);
  const p=digits(f.telefono), old=digits(row.phone);
  const commonPhone=p.length===10 && p===old;
  const addr=norm(f.direccion), current=norm(row.address);
  const commonAddress=/\d/.test(addr) && addr===current;
  if (!name || !self || (name!==self && !commonPhone) || (!commonPhone && !commonAddress)) return [];
  const home = prior ? null : new URL('/',official).href;
  const values:Record<Field,string|null|undefined> = { name:f.nombre, phone:p.length===10?f.telefono:null, address:f.direccion, hours:f.horario, website:home };
  return (Object.keys(limits) as Field[]).flatMap(field => {
    const after=clean(values[field],limits[field]), before=row[field];
    return !after || (field==='phone'?p===old:norm(after)===norm(before)) ? [] : [{field,before,after}];
  });
}
export function confirmedPatch(changes:Change[], selected:unknown): Partial<Record<Field,string>> | null {
  if (!Array.isArray(selected) || !selected.length || selected.length>Object.keys(limits).length) return null;
  const patch:Partial<Record<Field,string>>={};
  for (const item of selected) {
    const match=changes.find(c=>c.field===item?.field && c.before===item?.before && c.after===item?.after);
    if (!match || match.field in patch) return null;
    patch[match.field]=match.after;
  }
  return patch;
}
