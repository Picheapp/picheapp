'use client';
import {useState} from 'react';
import {createClient} from '@/lib/supabase/client';
import {saveAlerts} from './saveAlerts';

export default function Alerts({email,sms,verified,allowSMS,allowEmail}:{
  email:boolean;sms:boolean;verified:boolean;allowSMS:boolean;allowEmail:boolean
}) {
  const [ready,setReady] = useState(verified);
  const [phone,setPhone] = useState('');
  const [token,setToken] = useState('');
  const [sent,setSent] = useState(false);
  const [busy,setBusy] = useState(false);
  const [msg,setMsg] = useState('');
  async function verify() {
    const auth = createClient()?.auth;
    if (!auth || busy) return;
    const number = '+' + phone.replace(/\D/g,'');
    if (!/^\+[1-9]\d{9,14}$/.test(number)) {setMsg('Incluye el código del país, por ejemplo +1.');return;}
    setBusy(true);
    try {
      const result = sent ? await auth.verifyOtp({type:'phone_change',phone:number,token:token.trim()}) :
        await auth.updateUser({phone:number});
      if (result.error) throw result.error;
      if (sent) {setReady(true);setMsg('Teléfono verificado. Selecciona SMS para recibir avisos.');}
      else {setSent(true);setMsg('Escribe el código que recibiste.');}
    } catch {setMsg('No se pudo verificar. Revisa el número o el código.');}
    finally {setBusy(false);}
  }
  return <form className="panel form" action={async f=>setMsg(await saveAlerts(f))}>
    <h3>Avisos de mi cuenta</h3>
    {allowEmail && <label><input type="checkbox" name="email" defaultChecked={email}/> Recibir avisos por correo</label>}
    {allowSMS && !ready && <>
      <label className="field">Verifica tu teléfono para recibir SMS
        <input type="tel" placeholder="+1 787 555 0100" value={phone} disabled={sent} onChange={e=>setPhone(e.target.value)}/>
      </label>
      {sent && <label>Código <input inputMode="numeric" autoComplete="one-time-code" value={token} onChange={e=>setToken(e.target.value)}/></label>}
      <button type="button" disabled={busy} className="btn-s ghost" onClick={verify}>{sent?'Verificar':'Enviar código por SMS'}</button>
      {sent && <button type="button" className="btn-s ghost" onClick={()=>{setSent(false);setToken('');}}>Cambiar número</button>}
    </>}
    {allowSMS && ready && <label><input type="checkbox" name="sms" defaultChecked={sms}/> Acepto recibir SMS de actividad de mi cuenta. Puedo desactivarlos aquí.</label>}
    <button type="submit" className="cta navy">Guardar avisos</button>
    <span role="status">{msg}</span>
  </form>;
}
