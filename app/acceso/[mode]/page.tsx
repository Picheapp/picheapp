import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db, requireSession } from '@/lib/auth';
import { ENTRY_MODES, entryMode, visibleBusinessIds } from '@/lib/login-entry';
import { T } from '@/components/I18n';
import AccessHubTileMenu from './AccessHubTileMenu';
import './access-mode.css';

export const dynamic='force-dynamic';
export const metadata={title:'Mi espacio · PICHEA'};
type Owned={id:string;name:string};
type Team={listing_id:string};

export default async function AccessHub({params}:{params:Promise<{mode:string}>}){
 const mode=entryMode((await params).mode);
 if(!mode) notFound();
 const path='/acceso/'+mode;
 const s=await requireSession(path);
 const c=db();
 let businesses:Owned[]=[];
 if(c&&mode!=='usuario'){
  const email=s.user.email_confirmed_at ? s.user.email?.toLowerCase().trim() : undefined;
  const [owners,memberById,memberByEmail]=await Promise.all([
   mode==='empleado'?Promise.resolve(null):c.from('listings').select('id').eq('owner_id',s.user.id).limit(100),
   mode==='negocio'?Promise.resolve(null):c.from('listing_team').select('listing_id').eq('user_id',s.user.id).limit(100),
   mode==='negocio'||!email?Promise.resolve(null):c.from('listing_team').select('listing_id').eq('email',email).limit(100),
  ]);
  const team=[...((memberById?.data??[]) as Team[]),...((memberByEmail?.data??[]) as Team[])].map(x=>x.listing_id);
  const ids=visibleBusinessIds(mode,((owners?.data??[]) as {id:string}[]).map(x=>x.id),team);
  if(ids.length){
   const result=await c.from('listings').select('id,name').in('id',ids).order('name');
   businesses=(result.data??[]) as Owned[];
  }
 }
 const details=ENTRY_MODES[mode];
 return <section className="section access-hub" data-mode={mode} aria-labelledby="access-hub-name">
  <div className="access-hub-hero">
   <span>PICHEA</span><h1 id="access-hub-name"><T es={details.es} en={details.en}/></h1><p><T es={details.description} en={details.descriptionEn}/></p>
  </div>
  {mode==='usuario'||businesses.length>0 ?
   <><AccessHubTileMenu mode={mode} />
   {businesses.length>0&&<div className="panel access-hub-businesses"><h2><T es="Negocios con acceso" en="Businesses you can access"/></h2><ul>{businesses.map(x=><li key={x.id}><Link href={'/negocio/'+encodeURIComponent(x.id)}>{x.name}</Link></li>)}</ul></div>}
   <AccessHubTileMenu mode={mode} mobile /></> :
   <div className="panel access-hub-businesses">
     <h2><T es={mode==='negocio'?'Todavía no tienes un negocio':'No tienes negocios asignados'} en={mode==='negocio'?'You do not have a business yet':'No businesses are assigned to you'}/></h2>
     {mode==='negocio'?<Link className="cta" href="/publicar"><T es="Publicar un listing gratis" en="Create a free listing"/></Link>:<p><T es="Pídele al dueño que te añada a su equipo con el correo de tu cuenta." en="Ask the owner to add you to their team using your account email."/></p>}
   </div>}
   <Link className="access-hub-change" href="/entrar"><T es="Cambiar tipo de acceso" en="Switch entry type"/></Link>
 </section>;
}
