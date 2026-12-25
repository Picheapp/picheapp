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
  return <form action={action} className={css.form}>
    <label>Tu nombre<input name="name" defaultValue={v.name} autoComplete="name" maxLength={100} required /></label>
    <label>Tu negocio<input name="business" defaultValue={v.business} autoComplete="organization" maxLength={120} required /></label>
    <label>Teléfono o WhatsApp<input name="phone" defaultValue={v.phone} type="tel" autoComplete="tel" maxLength={40} placeholder="787-555-0102" required /></label>
    <label>Email (opcional)<input name="email" defaultValue={v.email} type="email" autoComplete="email" maxLength={254} /></label>
    <label>¿Cuántas tarjetas necesitas?<select name="plan" value={plan} onChange={e=>setPlan(e.target.value)}><option value="">No sé todavía</option>{plans.map(p => <option key={p.slug} value={p.slug}>{p.label}</option>)}</select></label>
    <label>Código promocional (opcional)<input name="coupon" value={coupon} onChange={e=>setCoupon(e.target.value.toUpperCase())} maxLength={40} autoCapitalize="characters" aria-describedby="promo-info" /></label>
    {whatsappOffer ? <div className={css.promo} id="promo-info">
      <p><strong>GRATIS2027:</strong> Solicita un año gratis de Connect para tu negocio.</p>
      <p className={css.small}>Confirmaremos si tu negocio pertenece al grupo de WhatsApp de Pichea antes de activar la oferta. No se te hará ningún cobro al solicitarla.</p>
    </div> : validPromo(normalizePromo(coupon)) ? <div className={css.promo} id="promo-info">
      <p><strong>¿Ya tienes cuenta en Pichea?</strong> Con el código {normalizePromo(coupon)} activas tu tarjeta digital gratis por 1 año, al momento, desde tu cuenta.</p>
      <a className={css.primary} href={'/panel/connect?cupon='+encodeURIComponent(normalizePromo(coupon))+'#codigo'}>Activar mi tarjeta con el código</a>
      <p className={css.small}>Si todavía no tienes cuenta, entra con Google, Apple o tu email y añade tu negocio. O llena este formulario y te ayudamos.</p>
    </div> : <p className={css.small} id="promo-info">Si tienes un código, escríbelo aquí. Un código de tarjeta gratis se activa al momento desde tu cuenta.</p>}
    <div className={css.trap} aria-hidden="true"><label>Sitio web<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
    <input type="hidden" name="source" value={source} />
    {state && <p role="alert" className={css.error}>{state.message}</p>}
    <button type="submit" className={css.primary} disabled={pending}>{pending ? 'Enviando…' : whatsappOffer ? 'Solicitar la oferta' : 'Solicitar activación'}</button>
    <p className={css.small}>Pichea usará estos datos para contactarte sobre tu tarjeta. No te cobramos nada al enviar. <a href="/privacidad">Privacidad</a></p>
  </form>;
}
