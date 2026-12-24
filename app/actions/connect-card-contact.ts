'use server';
import { createHash } from 'node:crypto';
import { headers } from 'next/headers';
import { db } from '@/lib/auth';
import { formatPhone } from '@/lib/connect-card';
import { safeEmail, validCardId, value } from '@/lib/connect-server';
export type CardContactState = { sent:boolean; message:string } | null;
export async function contactCard(_:CardContactState,f:FormData):Promise<CardContactState> {
 const en=f.get('language')==='en', fail=(es:string,english:string)=>({sent:false,message:en?english:es});
 const sent={sent:true,message:en?'Contact details sent.':'Tus datos se enviaron al negocio.'};
 if(value(f,'website',200))return sent;
 const id=value(f,'card',36), name=value(f,'name',120), e=value(f,'email',254).toLowerCase(), p=value(f,'phone',40);
 const email=e?safeEmail(e):null,phone=p?formatPhone(p):null;
 if(!validCardId(id)||!name||f.get('consent')!=='yes')return fail('Escribe tu nombre y acepta compartir tus datos.','Enter your name and agree to share your details.');
 if((!email&&!phone)||(e&&!email)||(p&&!phone))return fail('Necesitamos un correo o teléfono válido.','A valid email or phone is required.');
 const c=db(), unavailable=fail('Formulario no disponible. Usa otro botón de contacto.','This form is unavailable. Use another contact button.');
 if(!c)return unavailable;
 const h=await headers(), address=h.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
 const key=createHash('sha256').update(address||id+':'+(phone||email)).digest('hex');
 const r=await c.rpc('connect_receive_card_contact',{p_card_id:id,p_name:name,p_email:email,p_phone:phone,p_note:value(f,'note',500)||null,p_key:key});
 if(r.error)return unavailable;
 if(r.data==='limited')return fail('Demasiados intentos. Vuelve más tarde.','Too many attempts. Try again later.');
 return r.data==='sent'?sent:unavailable;
}