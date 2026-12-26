const DAY = 86_400_000;
export function instagramTokenNotice(expiration?: string, now=Date.now()) {
 const expires = expiration && /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d\d:\d\d)$/.test(expiration) ? Date.parse(expiration) : NaN;
 if(!Number.isFinite(expires))return {level:'unknown',text:'Vencimiento del token no registrado. Puedes verificar la conexión con Meta.'};
 const date = new Intl.DateTimeFormat('es-PR',{dateStyle:'medium',timeZone:'America/Puerto_Rico'}).format(expires);
 if(expires<=now)return {level:'expired',text:'La fecha de vencimiento registrada ya pasó ('+date+'). Verifica la conexión y actualiza la fecha al renovar.'};
 const days=Math.ceil((expires-now)/DAY);
 if(days<=7)return {level:'soon',text:'Al token le quedan '+days+' día(s), según la fecha registrada ('+date+'). Renuévalo antes de que venza.'};
 return {level:'ok',text:'Vencimiento registrado del token: '+date+'.'};
}

export function explainMetaError(message:string) {
 if(/código 190\b/.test(message))return 'Meta rechazó el token. Verifica la conexión y renueva la credencial si venció o fue revocada.';
 if(/código 9007\b|Meta no confirmó que el contenedor esté listo|Meta informa IN_PROGRESS/.test(message))return 'Meta todavía no confirmó el contenido. Revisa el contenedor original antes de reintentar.';
 if(/contenedor: ERROR|Meta informa ERROR/.test(message))return 'Meta no pudo procesar el archivo. Revisa el contenedor y valida el JPEG antes de volver a enviarlo.';
 if(/contenedor: EXPIRED|Meta informa EXPIRED/.test(message))return 'El contenedor venció. Verifica primero que la noticia no esté publicada en Instagram.';
 return null;
}

export function instagramPermalink(raw:unknown) {
 if(typeof raw!=='string')return null;
 try{
  const u=new URL(raw);
  if(u.protocol!=='https:'||u.port||u.username||u.password||!['www.instagram.com','instagram.com'].includes(u.hostname)||!/^\/(?:p|reel|tv)\/[A-Za-z0-9_-]+\/?$/.test(u.pathname))return null;
  return 'https://www.instagram.com'+u.pathname;
 }catch{return null;}
}
