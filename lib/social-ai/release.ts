export const JOINT_PREFIX='Salida conjunta: ';
export function canCompleteWeb(j:{state:string;last_error:string|null;ig_post_id:string|null}){
 return j.state==='needs_review' && (j.last_error||'').startsWith(JOINT_PREFIX) && /^\d{1,30}$/.test(j.ig_post_id||'');
}
export function isAllowedEditorialAsset(raw:string,supabaseUrl?:string){
 try{
  const u=new URL(raw);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash)return false;
  if(u.hostname==='pichea-noticias-media-pichea-apps-projects.vercel.app')return /\.jpe?g$/i.test(u.pathname);
  return !!supabaseUrl && u.origin===new URL(supabaseUrl).origin && u.pathname.startsWith('/storage/v1/object/public/pichea-editorial/') && /\.jpe?g$/i.test(u.pathname);
 }catch{return false;}
}
export async function coordinatedRelease(ops:{prepare:()=>Promise<void>;publishInstagram:()=>Promise<string>;persistReceipt:(id:string)=>Promise<void>;finalizeWeb:()=>Promise<void>}){
 await ops.prepare();
 const id=await ops.publishInstagram();
 if(!/^\d{1,30}$/.test(id))throw new Error('Meta no devolvió un ID de publicación válido.');
 await ops.persistReceipt(id);
 await ops.finalizeWeb();
}
