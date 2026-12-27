import Link from 'next/link';
import PanelShell from '../PanelShell';
import { requireSession } from '@/lib/auth';
import { canEditListingTax } from '@/lib/listing-tax';
import TaxDraft from './TaxDraft';
import { taxPreviewSession } from './tax-preview';

export const dynamic = 'force-dynamic';
export const metadata = { title:'Impuestos de mi negocio — Pichea',robots:{index:false,follow:false} };
export default async function OwnerTax({searchParams}:{searchParams:Promise<{negocio?:string}>}){
 const actor=await taxPreviewSession(false);
 const sp=await searchParams, se=await requireSession('/panel/impuestos');
 const reply=await actor.c?.from('listings').select('id,name,owner_id').eq('owner_id',actor.userId).order('name').limit(100);
 const owned=(reply?.data||[]).filter(l=>canEditListingTax({...actor,isAdmin:false},l.owner_id));
 const current=owned.find(l=>l.id===sp.negocio)??owned[0];
 return <PanelShell se={se} tab="impuestos" title="Impuestos del negocio" subtitle="Prueba de impuestos por negocio">
  <section className="section">
   <p>Prueba solamente. Los borradores se guardan en tu navegador; no cambian el cobro real.</p>
   {owned.length>1&&<nav className="row gap-8" style={{flexWrap:'wrap'}} aria-label="Negocios propios">{owned.map(l=><Link className="pill-btn" aria-current={l.id===current?.id?'page':undefined} key={l.id} href={'/panel/impuestos?negocio='+encodeURIComponent(l.id)}>{l.name}</Link>)}</nav>}
   {current?<><h2>{current.name}</h2><TaxDraft key={current.id} scope={JSON.stringify([actor.userId,current.id])}/></>:<p>{reply?.error?'No se pudieron cargar los negocios.':'Solo el titular puede editar los impuestos de su ficha. Si eres parte del equipo, pídele al titular que lo configure.'}</p>}
  </section></PanelShell>;
}
