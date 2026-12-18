import {createHmac,timingSafeEqual} from 'node:crypto';
export function verifiedTwilio(url:string,fields:URLSearchParams,token:string,signature:string){
 // Form webhooks only. Reject duplicated parameters, rather than accepting ambiguous values.
 const keys=[...fields.keys()].sort();if(new Set(keys).size!==keys.length||!token||!signature)return false;
 const value=url+keys.map(k=>k+fields.get(k)).join('');
 const expected=Buffer.from(createHmac('sha1',token).update(value).digest('base64'));
 const actual=Buffer.from(signature);return expected.length===actual.length&&timingSafeEqual(expected,actual);
}
export const xml=(s:string)=>s.replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[v]||v));
export function receptionUrl(id:string){const base=process.env.VOICE_WEBHOOK_BASE_URL;try{const u=new URL(base||'');if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)return null;return u.origin+'/api/voice/reception/'+encodeURIComponent(id);}catch{return null;}}
export function receptionIntent(s:string){const q=s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');if(/horario|hora|abre|abren|cierra|cierran/.test(q))return 'hours';if(/ubicacion|direccion|donde|queda|llegar/.test(q))return 'address';if(/reserva|cita|mesa|reservar|disponibilidad/.test(q))return 'booking';if(/telefono|contacto|persona|humano|hablar|llamar/.test(q))return 'contact';if(/servicio|menu|precio|ofrece|informacion|pregunta/.test(q))return 'faq';return 'unknown';}
