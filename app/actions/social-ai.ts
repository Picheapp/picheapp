'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireAdmin, audit } from '@/lib/auth';
import { scan, generate, publishInstagram, reject, verifyInstagram, prepareExistingInstagram, recoverInstagram, publishBoth, completeJointWeb, checkEditorialCovers, instagramJobLink } from '@/lib/social-ai/service';
const PAGE='/admin/social-ai';
export async function socialAction(f: FormData) {
 const s=await requireAdmin(PAGE);
 const id=String(f.get('id')||''), action=String(f.get('action')||'');
 let instagramLink:string|undefined;
 let message=''; let failed=false;
 try {
  if(action==='scan') { const r=await scan(); message=r.created+' nuevas noticias. Fuentes no disponibles: '+(r.failed.join(', ')||'ninguna'); }
  else if(action==='verify') { const r=await verifyInstagram(); message='Conexión verificada: @'+r.username; }
  else {
   if(!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Identificador inválido.');
   if(action==='prepare-existing-instagram') {
    const photo=f.get('photo');
    if(!(photo instanceof File)||f.get('photo_approved')!=='on')throw new Error('Adjunta el JPEG y confirma los derechos y que la noticia no esté publicada en el feed.');
    await prepareExistingInstagram(id,photo,String(f.get('caption')||''),String(f.get('photo_credit')||''));
    message='Foto y texto listos. Todavía no se publicó en Instagram.';
   }
   else if(action==='generate') {await generate(id);message='Portadas generadas. Revisa imágenes y titulares.';}
   else if(action==='inspect-covers') {await checkEditorialCovers(id);message='Las dos portadas pasaron la revisión técnica. No se publicó nada.';}
   else if(action==='instagram-link') {instagramLink=await instagramJobLink(id);}
   else if(action==='both') {
    if(f.get('editorial_approved')!=='on')throw new Error('Confirma fuentes, artes y derechos antes de publicar.');
    await publishBoth(id);message='Publicación confirmada en Pichea e Instagram.';
   }
   else if(action==='complete-joint-web') {await completeJointWeb(id);message='Web completada sin reenviar a Instagram.';}
   else if(action==='instagram') {await publishInstagram(id);message='Publicación de Instagram confirmada por Meta.';}
   else if(action==='recover-instagram') {await recoverInstagram(id);message='Publicación confirmada por Meta con el contenedor original.';}
   else if(action==='reject') {await reject(id);message='Noticia descartada.';}
   else throw new Error('Acción inválida.');
  }
  if(!['inspect-covers','instagram-link'].includes(action))await audit(s.user.email,'Pichea Social AI: '+action,id||undefined);
 } catch(e) { failed=true; message=e instanceof Error ? e.message.replace(/https?:\/\/\S+/g,'[url]').slice(0,250) : 'No se pudo completar.'; }
 if(!failed&&instagramLink)redirect(instagramLink);
 if(!['inspect-covers','instagram-link','verify'].includes(action)) {
  revalidatePath(PAGE); revalidatePath('/noticias'); revalidatePath('/');
 }
 redirect(PAGE+'?'+(failed?'error':'ok')+'='+encodeURIComponent(message));
}
