import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { DashHero, Sec, Notice } from '@/components/Dash';
import { jobs, settings, publicWebSlugs, instagramPostChoices, type InstagramPostChoice, type Job } from '@/lib/social-ai/service';
import { socialAction } from '@/app/actions/social-ai';
import { topicOf } from '@/lib/news';
import { caption, canRecoverMedia } from '@/lib/social-ai/core';

import { explainMetaError } from '@/lib/social-ai/panel-status';
import { canCompleteWeb, JOINT_PREFIX } from '@/lib/social-ai/release';

export const dynamic='force-dynamic';
export const maxDuration=300;
export const metadata={title:'Pichea Social AI — Admin'};
const LABELS:Record<string,string>={draft:'Borrador',generating:'Generando imágenes',ready:'Listo para revisar',web_published:'En Pichea · pendiente de Instagram',publishing:'Enviando a Instagram',published:'Publicado en ambos',needs_review:'Revisar en Instagram',failed:'Error de generación',rejected:'Descartado'};
function Button({action,id,label,disabled=false}:{action:string;id?:string;label:string;disabled?:boolean}) {
 return <form action={socialAction}><input type="hidden" name="action" value={action}/>{id&&<input type="hidden" name="id" value={id}/>}<button className="btn" type="submit" disabled={disabled} style={{border:'1px solid var(--line,#cbd5e1)',padding:'10px 14px',borderRadius:10,fontWeight:700,opacity:disabled ? 0.5 : 1}}>{label}</button></form>;
}
export default async function Page({searchParams}:{searchParams:Promise<{ok?:string;error?:string}>}) {
 const se=await requireAdmin('/admin/social-ai'),sp=await searchParams,cfg=settings();
 let web:Set<string>|null=null;
 let list:Job[]=[];let choices:InstagramPostChoice[]=[];let ready=true;
 try {[list,choices]=await Promise.all([jobs(),instagramPostChoices()]);} catch {ready=false;}
 if(ready)try {web=await publicWebSlugs(list);}catch{/* Unknown is distinct from not published. */}
 const queued=new Set(list.map(j=>j.slug));
 return <>
 <DashHero title="Pichea Social AI" subtitle="Redacción, portadas y publicación directa en Instagram" s={se} active="/admin" back="/admin/noticias"/>
 <Sec>
  <Link href="/admin/noticias">← Noticias y blog</Link>
  {sp.ok&&<Notice>{sp.ok}</Notice>}{sp.error&&<Notice kind="err">{sp.error}</Notice>}
  {!ready&&<Notice kind="err">La migración de Social AI aún no está disponible en esta base de datos.</Notice>}
  <div className="panel" style={{display:'grid',gap:16}}>
   <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(145px,1fr))',gap:12}}>
    {[['Borradores',list.filter(j=>j.state==='draft').length],['Por revisar',list.filter(j=>j.state==='ready').length],['En Pichea',web?.size??'—'],['En Instagram',list.filter(j=>!!j.ig_post_id).length]].map(([label,n])=><div key={label} style={{border:'1px solid var(--line,#cbd5e1)',padding:16,borderRadius:14}}><small>{label}</small><h2 style={{margin:'5px 0'}}>{n}</h2></div>)}
   </div>
   <div style={{display:'flex',gap:10,flexWrap:'wrap'}}><Button action="scan" label="Buscar noticias con IA" disabled={!ready}/><Button action="verify" label="Verificar @pichea.pr" disabled={!cfg.instagram}/></div>
   <p className="sub">Imágenes: {cfg.images?'API configurada':'pendiente de conectar'} · Instagram: {cfg.instagram?'credenciales configuradas (verificar)':'pendiente de conectar'} · Automatización: {cfg.automation?'activa':'desactivada'} · Publicación automática: {cfg.autoPublish?'habilitada con revisión IA':'desactivada'}.</p>
   {cfg.instagram&&(cfg.tokenNotice.level==='soon'||cfg.tokenNotice.level==='expired'?<Notice kind="err">{cfg.tokenNotice.text}</Notice>:<p className="sub">{cfg.tokenNotice.text}</p>)}
   <p className="sub">Fuentes: El Vocero, El Nuevo Día, Primera Hora, Metro, NYT, CNN, Fox News, Billboard, NASA y The Verge. Se muestran solo noticias recientes con fuente. Verifica las imágenes de IA y los hechos antes de publicar.</p>
  </div>
 </Sec>
 <Sec title="Preparar una noticia ya publicada">
  {ready&&<form action={socialAction} className="panel" style={{display:'grid',gap:12}}>
   <input type="hidden" name="action" value="prepare-existing-instagram"/>
   <label className="field">Noticia en Pichea <select name="id" required defaultValue=""><option value="" disabled>Selecciona una noticia que ya esté en la web</option>{choices.filter(p=>!queued.has(p.slug)).map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
   <label className="field">Foto para Instagram (JPEG, hasta 700 KB) <input type="file" name="photo" accept="image/jpeg,.jpg,.jpeg" required/></label>
   <label className="field">Texto de Instagram <textarea name="caption" maxLength={1800} rows={5} required/></label>
   <label className="field">Crédito de la foto <input type="text" name="photo_credit" maxLength={200} required/></label>
   <label><input type="checkbox" name="photo_approved" required/> Confirmo los derechos de uso de la foto y que esta noticia no está publicada en el feed.</label>
   <button className="btn" type="submit">Preparar para @pichea.pr</button>
   <small>Preparar guarda la imagen editorial. No publica en Instagram ni modifica la noticia en la web.</small>
  </form>}
 </Sec>
 <Sec title="Cola editorial" last>
 {ready&&!list.length&&<div className="panel">No hay borradores. Pulsa Buscar noticias con IA para preparar una nueva edición.</div>}
 <div style={{display:'grid',gap:16}}>
 {list.map(j=><article className="panel" key={j.id} style={{display:'grid',gap:12}}>
  <div style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}><strong style={{color:topicOf(j.draft.topic).color}}>{topicOf(j.draft.topic).label}</strong><small>{canCompleteWeb(j)?'Instagram confirmado · falta web':j.state==='needs_review'&&(j.last_error||'').startsWith(JOINT_PREFIX)?'Salida conjunta sin confirmar':j.state==='publishing'&&(j.last_error||'').startsWith(JOINT_PREFIX)?'Salida web e Instagram en proceso':LABELS[j.state]||j.state}</small></div>
  <h3 style={{margin:0}}>{j.draft.title}</h3><p>{j.draft.summary}</p><details><summary>Ver artículo y fuentes ({j.draft.sources.length})</summary><p style={{whiteSpace:'pre-wrap'}}>{j.draft.body}</p><ul>{j.draft.sources.map(s=><li key={s.url}><a href={s.url} target="_blank" rel="noreferrer noopener">{s.name}: {s.title}</a> · {new Date(s.date).toLocaleDateString('es-PR')}</li>)}</ul></details>
  {j.draft.sensitive&&<small>Revisión editorial requerida: tema sensible o datos sin confirmar.</small>}
  {(j.web_image||j.social_image)&&<div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(140px,1fr))',gap:14}}>
  {j.web_image&&<figure style={{margin:0}}><img src={j.web_image} alt="Portada ilustrativa web" style={{width:'100%',borderRadius:10,display:'block'}}/><figcaption>Portada de Pichea</figcaption></figure>}
  {j.social_image&&<figure style={{margin:0}}><img src={j.social_image} alt={j.draft.manualInstagram?'Foto editorial para Instagram':'Arte ilustrativo Instagram'} style={{width:'100%',maxWidth:420,borderRadius:10,display:'block'}}/><figcaption>Arte para Instagram · verifica el texto</figcaption></figure>}
  </div>}
  {j.draft.manualInstagram&&<details open><summary>Texto para @pichea.pr</summary><p style={{whiteSpace:'pre-wrap'}}>{caption(j.draft,j.slug)}</p></details>}
  {j.last_error&&<Notice kind="err">{explainMetaError(j.last_error)||j.last_error}</Notice>}
  <div style={{display:'flex',gap:12,flexWrap:'wrap',alignItems:'center'}}>
   {web?.has(j.slug)?<Link href={'/noticias/'+encodeURIComponent(j.slug)} target="_blank" rel="noopener noreferrer">Abrir en Pichea</Link>:<small>{web?'Web: no publicada':'Web: estado sin confirmar'}</small>}
   {j.ig_post_id?<Button action="instagram-link" id={j.id} label="Abrir en Instagram" disabled={!cfg.instagram}/>:<small>{j.ig_container_id?'Instagram: envío sin confirmar':'Instagram: sin recibo de publicación'}</small>}
  </div>
  {j.ig_post_id&&<small>Meta ID: {j.ig_post_id}</small>}
  {j.ig_container_id&&!j.ig_post_id&&<small>Contenedor: {j.ig_container_id}. No reintentar sin verificar en Meta.</small>}
  <div style={{display:'flex',flexWrap:'wrap',gap:10}}>
   {['draft','failed'].includes(j.state)&&<Button action="generate" id={j.id} label="Crear imágenes" disabled={!cfg.images}/>}
   {['draft','ready'].includes(j.state)&&j.web_image&&j.social_image&&!j.ig_container_id&&!j.ig_post_id&&<form action={socialAction} style={{display:'grid',gap:8}}>
    <input type="hidden" name="action" value="both"/><input type="hidden" name="id" value={j.id}/>
    <label><input type="checkbox" name="editorial_approved" required/> Revisé los datos, las dos portadas y sus derechos.</label>
    <button className="btn" type="submit" disabled={!cfg.instagram}>Publicar en web e Instagram</button>
    <small>La web no sale hasta que Meta confirme Instagram.</small>
   </form>}
   {['draft','ready'].includes(j.state)&&j.web_image&&j.social_image&&<Button action="inspect-covers" id={j.id} label="Verificar portadas sin publicar"/>}
   {canCompleteWeb(j)&&<Button action="complete-joint-web" id={j.id} label="Completar solo la web (Instagram confirmado)"/>}
   {j.state==='web_published'&&<Button action="instagram" id={j.id} label="Publicar en Instagram" disabled={!cfg.instagram}/>}
   {canRecoverMedia(j)&&<Button action="recover-instagram" id={j.id} label="Verificar y recuperar en Instagram" disabled={!cfg.instagram}/>}
   {['draft','ready','failed'].includes(j.state)&&<Button action="reject" id={j.id} label="Descartar"/>}
  </div>
 </article>)}
 </div>
 </Sec>
 </>;
}
