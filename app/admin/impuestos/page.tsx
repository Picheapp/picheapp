import SubShell from '@/components/panel/SubShell';
import Link from 'next/link';
import { canEditListingTax } from '@/lib/listing-tax';
import TaxDraft from '@/app/panel/impuestos/TaxDraft';
import { taxPreviewSession } from '@/app/panel/impuestos/tax-preview';

export const dynamic = 'force-dynamic';
export const metadata = { title:'Impuestos de negocios — Admin Pichea',robots:{index:false,follow:false} };
export default async function AdminTax({searchParams}:{searchParams:Promise<{negocio?:string;q?:string}>}){
 const actor=await taxPreviewSession(true);
 const sp=await searchParams;
 const q=typeof sp.q==='string'?sp.q.trim().slice(0,100).replace(/[%,_()\\]/g,' ').trim():'';
 let query=actor.c?.from('listings').select('id,name,owner_id');
 if(query && q) query=query.ilike('name','%'+q+'%');
 const result=await query?.order('name').limit(60);
 const listings=result?.data||[];
 const current=listings.find(l=>l.id===sp.negocio)??listings[0];
 return <SubShell base="/admin" tab="negocios" title="Impuestos de negocios" subtitle="Borradores de prueba: no cambian lo que cobran los negocios" back="/admin?tab=negocios">
  <section className="section">
   <p>Solo administración. Busca cualquier ficha por su nombre. La prueba guarda borradores locales; no actualiza los cobros de los negocios.</p>
   <form className="form" action="/admin/impuestos" method="get"><label htmlFor="tax-q">Buscar negocio por nombre</label><input id="tax-q" type="search" name="q" defaultValue={q} maxLength={100}/><button type="submit" className="btn-s">Buscar</button></form>
   {!!listings.length&&<nav className="row gap-8" style={{flexWrap:'wrap'}} aria-label="Fichas encontradas">{listings.map(l=><Link className="pill-btn" aria-current={l.id===current?.id?'page':undefined} key={l.id} href={'/admin/impuestos?'+new URLSearchParams({q,negocio:l.id}).toString()}>{l.name}</Link>)}</nav>}
   {current && canEditListingTax(actor,current.owner_id)?<><h2>{current.name}</h2><TaxDraft key={current.id} scope={JSON.stringify([actor.userId,current.id])}/></>:<p>{result?.error?'No se pudieron cargar las fichas.':'No hay fichas con ese nombre.'}</p>}
  </section></SubShell>;
}
