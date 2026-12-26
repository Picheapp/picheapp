'use client';
import { useActionState, useEffect, useState } from 'react';
import { requestCard } from '@/app/actions/connect-leads';
import css from './tarjeta.module.css';
import { normalizePromo, validPromo, WHATSAPP_OFFER } from '@/lib/connect-promo-code';

export default function LeadForm({ plans, whatsapp }: { plans: { slug: string; label: string }[]; whatsapp: string }) {
  const [state, action, pending] = useActionState(requestCard, null);
  const [plan,setPlan]=useState('');
  const [coupon,setCoupon]=useState('');
  const [source, setSource] = useState('');
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const requested=p.get('plan');
    if(requested && plans.some(x=>x.slug===requested)) setPlan(requested);
    const code=p.get('cupon');
    if(code){const c=normalizePromo(code); if(validPromo(c)) setCoupon(c);}
    setSource(['utm_source', 'utm_medium', 'utm_campaign'].map(k => p.get(k)).filter(Boolean).join(' / ').slice(0, 120));
    function selectPlan(event:MouseEvent){
      if(event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
      const element=event.target instanceof Element?event.target.closest<HTMLAnchorElement>('a[data-connect-plan]'):null;
      const slug=element?.dataset.connectPlan;
      if(!slug || !plans.some(x=>x.slug===slug))return;
      event.preventDefault();
      setPlan(slug);
      const url=new URL(window.location.href);
      url.searchParams.set('plan',slug);
      url.hash='inscribirme';
      window.history.replaceState(window.history.state,'',url);
      document.getElementById('inscribirme')?.scrollIntoView();
      document.querySelector<HTMLInputElement>('#inscribirme input[name="name"]')?.focus({preventScroll:true});
    }
    document.addEventListener('click',selectPlan);
    return ()=>document.removeEventListener('click',selectPlan);
  }, [plans]);
  const v = state?.values ?? {};
  const whatsappOffer = normalizePromo(coupon) === WHATSAPP_OFFER;
  if (state?.ok) return <div className={css.form} role="status" id="inscripcion-recibida"><h3>¡Listo!</h3><p>{state.message}</p>{state.activate&&<a className={css.primary} href={state.activate}>Activar mi tarjeta gratis</a>}<a className={css.secondary} href={whatsapp}>Escribir ahora por WhatsApp</a></div>;
  const code=normalizePromo(coupon);
  return <form action={action} className={css.form} id="lead-form">
    <fieldset className={css.group}>
      <legend>1. Tus datos</legend>
      <label>Tu nombre<input name="name" defaultValue={v.name} autoComplete="name" maxLength={100} required /></label>
      <label>Tu negocio<input name="business" defaultValue={v.business} autoComplete="organization" maxLength={120} required /></label>
      <label>Teléfono o WhatsApp<input name="phone" defaultValue={v.phone} type="tel" inputMode="tel" autoComplete="tel" maxLength={40} placeholder="787-555-0102" required /></label>
      <label>Email <span className={css.opt}>(opcional)</span><input name="email" defaultValue={v.email} type="email" inputMode="email" autoComplete="email" maxLength={254} /></label>
    </fieldset>
    <fieldset className={css.group}>
      <legend>2. ¿Cuántas tarjetas necesitas?</legend>
      <div className={css.choices}>
        <label className={css.choice}><input type="radio" name="plan" value="" checked={plan===''} onChange={()=>setPlan('')} /><span>No sé todavía</span></label>
        {plans.map(p => <label key={p.slug} className={css.choice}><input type="radio" name="plan" value={p.slug} checked={plan===p.slug} onChange={()=>setPlan(p.slug)} /><span>{p.label}</span></label>)}
      </div>
    </fieldset>
    <fieldset className={css.group}>
      <legend>3. Código promocional <span className={css.opt}>(opcional)</span></legend>
      <input className={css.code} name="coupon" value={coupon} onChange={e=>setCoupon(e.target.value.toUpperCase())} maxLength={40} placeholder="Ej. GRATIS2027" autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="done" aria-label="Código promocional" aria-describedby="promo-info" />
      {whatsappOffer ? <div className={css.promo} id="promo-info">
        <p><strong>GRATIS2027:</strong> pides un año gratis de tarjeta digital para tu negocio.</p>
        <p className={css.small}>Antes de activarla confirmamos que tu negocio es del grupo de WhatsApp de Pichea. No se te cobra nada al pedirla.</p>
      </div> : validPromo(code) ? <div className={css.promo} id="promo-info">
        <p><strong>¿Ya tienes cuenta en Pichea?</strong> Con el código {code} activas tu tarjeta al momento desde tu cuenta.</p>
        <a className={css.primary} href={'/panel/connect?cupon='+encodeURIComponent(code)+'#codigo'}>Activar con el código</a>
        <p className={css.small}>Si todavía no tienes cuenta, envía este formulario y te ayudamos.</p>
      </div> : <p className={css.small} id="promo-info">Si alguien te dio un código, escríbelo aquí.</p>}
    </fieldset>
    <div className={css.trap} aria-hidden="true"><label>Sitio web<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
    <input type="hidden" name="source" value={source} />
    {state && <p role="alert" className={css.error}>{state.message}</p>}
    <button type="submit" className={css.primary} disabled={pending}>{pending ? 'Enviando…' : whatsappOffer ? 'Pedir mi año gratis' : 'Enviar solicitud'}</button>
    <p className={css.small}>Pichea usa estos datos solo para contactarte sobre tu tarjeta. <a href="/privacidad">Privacidad</a></p>
  </form>;
}
