'use client';
import { useActionState,useState } from 'react';
import { contactCard } from '@/app/actions/connect-card-contact';
export default function CardContactForm({cardId,business,english}:{cardId:string;business:string;english:boolean}) {
 const [open,setOpen]=useState(false),[result,submit,pending]=useActionState(contactCard,null);
 const t=(es:string,en:string)=>english?en:es;
 return <section aria-label={t('Compartir datos','Share your details')} style={{padding:'12px 0'}}>
 <button type="button" className="btn-s" onClick={()=>setOpen(!open)} aria-expanded={open} aria-controls="connect-contact-form">{t('Compartirme tus datos','Share your contact details')}</button>
 {open&&<div id="connect-contact-form">{result?.sent?<p role="status">{result.message}</p>:<form action={submit} style={{display:'grid',gap:8,marginTop:10}}>
 <input type="hidden" name="card" value={cardId}/><input type="hidden" name="language" value={english?'en':'es'}/>
 <label className="field">{t('Nombre','Name')}<input name="name" autoComplete="name" required maxLength={120}/></label>
 <p>{t('Escribe un email o teléfono.','Enter an email or phone.')}</p>
 <label className="field">Email<input name="email" type="email" autoComplete="email" maxLength={254}/></label>
 <label className="field">{t('Teléfono','Phone')}<input name="phone" type="tel" autoComplete="tel" maxLength={40}/></label>
 <label className="field">{t('Mensaje (opcional)','Message (optional)')}<textarea name="note" maxLength={500}/></label>
 <label hidden aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off"/></label>
 <label><input name="consent" type="checkbox" value="yes" required/> {t('Acepto que '+business+' reciba mis datos y me contacte sobre esta solicitud.','I agree that '+business+' may receive my details and contact me about this request.')}</label>
 {result&&<p role="alert">{result.message}</p>}
 <button className="cta" disabled={pending}>{pending?t('Enviando…','Sending…'):t('Enviar mis datos','Send my details')}</button>
 </form>}</div>}</section>;
}