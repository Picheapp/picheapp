import { individualConnectOffer, publicConnectMonthlyCents } from '@/lib/connect-public-pricing';
import type { Metadata } from 'next';
import { db } from '@/lib/auth';
import { googleWallet } from '@/lib/google-wallet';
import { WHATSAPP_NUMBER } from '@/lib/config';
import { publicUrl } from '@/lib/public-sections';
import Demo from './Demo';
import LeadForm from './LeadForm';
import css from './tarjeta.module.css';

export const revalidate = 300;
const title = 'Pichea Digital Card | Tarjeta digital para negocios en Puerto Rico';
const description = 'Comparte tu contacto, WhatsApp, enlaces y reservas con un QR. Personaliza tu tarjeta digital y administra tu pase desde Pichea Connect.';
export const metadata: Metadata = {
  title, description, alternates: { canonical: publicUrl('/tarjeta-digital') },
  openGraph: { title, description, url: publicUrl('/tarjeta-digital'), type: 'website', images: [{ url: publicUrl('/tarjeta-digital/portada.jpg'), width: 1200, height: 630, alt: 'Tarjeta digital de PICHEA Connect' }] },
};
type Plan = { slug: string; label: string; max_active_cards: number | null; monthly_cents: number | null };
const usd = new Intl.NumberFormat('es-PR', { style: 'currency', currency: 'USD' });
const img = (n: string) => '/tarjeta-digital/' + n;
// Google Wallet solo se menciona cuando está prendido en Vercel.
const rows = (google: boolean) => [
  { image: 'demo-perfil.webp', w: 425, h: 895, alt: 'Captura de la tarjeta de ejemplo de Café La Ceiba con foto, datos y botón Agendar cita', title: 'Te encuentran y te contactan rápido', text: 'Reúne tu WhatsApp, menú, redes y enlaces en una sola página. Si ofreces citas, activa el botón en tu tarjeta.' },
  { image: 'demo-personaliza.webp', w: 425, h: 696, alt: 'Captura del demo interactivo con selector de profesión, nombre del negocio, colores y fondo', title: 'Tu marca, sin mandar a imprimir otra vez', text: 'Personaliza foto, portada, colores y botones desde Connect. Prueba los controles en el demo antes de solicitar tu tarjeta.' },
  { image: 'demo-qr.webp', w: 425, h: 594, alt: 'Captura del código QR dentro de la tarjeta de ejemplo', title: 'Comparte por enlace o por QR', text: 'Tu cliente abre el perfil en el navegador. Desde Connect, puedes guardar tu pase en ' + (google ? 'Apple Wallet o Google Wallet' : 'Apple Wallet') + ' y mostrarlo desde tu celular.' },
];
const steps = [['Nos escribes', 'Llenas el formulario y te ayudamos a escoger el plan.'], ['La diseñas', 'Pones tus fotos, tu color, tus datos y tus enlaces.'], ['La compartes', 'Por enlace, por WhatsApp o con el código QR en tu local, tu guagua o tu uniforme.']];
const faq = (google: boolean) => [
  ['¿Funciona en Android?', google ? 'Sí. La tarjeta es un enlace que abre en cualquier teléfono, y el dueño puede guardar su pase en Google Wallet desde Connect.' : 'Sí. La tarjeta es un enlace que abre en cualquier teléfono. Apple Wallet es solo para iPhone.'],
  ['¿Mi cliente tiene que bajar una app?', 'No. Escanea el código o abre el enlace, y ya.'],
  ['¿Y si cambio de número o de puesto?', 'Lo cambias en tu panel. El enlace y el código QR siguen siendo los mismos, así que lo que ya imprimiste sirve. ' + (google ? 'Quien la tenga en Apple Wallet o en la Billetera de Google debe añadirla otra vez para ver los datos nuevos ahí.' : 'Quien la tenga en Apple Wallet debe añadirla otra vez para ver los datos nuevos ahí.')],
  ['¿Cómo funcionan las citas?', 'Tu tarjeta trae su propio calendario: escoges tus días y tu horario, y tu cliente pide la hora. Tú la confirmas. Si ya usas otro sistema de citas, el botón puede abrir ese.'],
  ['¿Cómo pago?', 'Por ahora activamos los planes contigo, sin compra en línea. Te contactamos después de que envíes el formulario.'],
];

export default async function TarjetaDigital() {
  const { data } = await db()?.from('connect_plans').select('slug,label,max_active_cards,monthly_cents').eq('visible', true).order('sort_order') ?? { data: null };
  const google = Boolean(googleWallet());
  const plans = (data ?? []) as Plan[], priced = plans.map(publicConnectMonthlyCents).filter((c): c is number => c !== null), from = priced.length ? Math.min(...priced) : null;
  const individualIsEntry = plans.some(p => p.slug === individualConnectOffer.slug) && from === individualConnectOffer.monthlyCents;
  const cards = (p: Plan) => p.max_active_cards === null ? 'Equipos grandes' : p.max_active_cards === 1 ? '1 tarjeta' : 'Hasta ' + p.max_active_cards + ' tarjetas';
  const phoneHref = 'tel:+' + WHATSAPP_NUMBER;
  const leadPlans = plans.map(p=>({slug:p.slug,label:p.label+' · '+cards(p)}));
  const whatsapp = 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent('Hola, quiero una tarjeta digital para mi negocio.');
  return <div className={css.page} data-digital-card-product>
    <div className={css.productNav}>
      <div className={css.navInner}>
        <a className={css.productBrand} href="#inicio" aria-label="Inicio de Pichea Digital Card"><span className={css.brandIcon}><img src="/logo-192.png" alt="" width={30} height={30}/></span><span><strong>Digital Card</strong><small>por Pichea</small></span></a>
        <nav aria-label="Digital Card" className={css.navLinks}><a href="#demo">Demo</a><a href="#funciones">Funciones</a>{plans.length>0&&<a href="#planes">Planes</a>}<a href="/panel/connect">Mi panel</a></nav>
        <a className={css.navMain} href="#inscribirme">Solicitar</a>
      </div>
    </div>

    <section className={css.hero} id="inicio" aria-labelledby="digital-title">
      <div className={css.inner}>
        <div className={css.copy}>
          <p className={css.eyebrow}>PICHEA DIGITAL CARD · HECHO EN PUERTO RICO</p>
          <h1 id="digital-title">Tu negocio, <span>a un toque.</span></h1>
          <p className={css.intro}>Pon tu contacto, WhatsApp, menú y reservas en una tarjeta digital. Compártela por enlace o QR. Quien la recibe no tiene que descargar una app.</p>
          <div className={css.actions}><a className={css.primary} href="#inscribirme">Quiero mi tarjeta <span aria-hidden="true">↗</span></a><a className={css.ghost} href={phoneHref}>Llamar</a><a className={css.demoLink} href="#demo">Ver demo</a></div>
          {from !== null && <p className={css.heroPrice}>{individualIsEntry ? <><strong>{usd.format(individualConnectOffer.annualCents / 100)}</strong> al año <span>o {usd.format(from / 100)} al mes</span></> : <>Desde <strong>{usd.format(from / 100)}</strong> al mes</>}</p>}
          <p className={css.small}>Solicita sin pagar. Te contactamos para activar tu tarjeta.</p>
          <ul className={css.badges} aria-label="Formas de compartir"><li>QR y enlace</li><li>Apple Wallet</li>{google&&<li>Google Wallet</li>}</ul>
          <section className={css.quickLead} id="inscribirme" aria-labelledby="lead-title">
            <h2 id="lead-title">Solicita tu tarjeta</h2>
            <p>Déjanos tus datos y te llamamos. No tienes que pagar ahora.</p>
            <LeadForm whatsapp={whatsapp} plans={leadPlans}/>
          </section>
        </div>
        <div className={css.demoArea} id="demo" aria-label="Demo interactivo de Digital Card">
          <div className={css.demoTitle}><span>DEMO INTERACTIVO</span><a href="#video">Ver video</a></div>
          <Demo google={google} />
        </div>
      </div>
    </section>

    <section className={css.strip} aria-label="Ventajas"><ul className={css.wrap}><li><b>Sin app para tus clientes</b><span>Se abre directo en el navegador.</span></li><li><b>Tu QR no cambia</b><span>Actualiza tus datos sin reimprimirlo.</span></li><li><b>No requiere un plan Pro</b><span>Digital Card es un producto aparte.</span></li></ul></section>

    <section id="funciones" className={css.features} aria-labelledby="functions-title">
      <div className={css.wrap}>
        <p className={css.eyebrow}>UNA TARJETA QUE PUEDES ACTUALIZAR</p><h2 id="functions-title">Ve cómo funciona antes de solicitarla.</h2>
        <div className={css.featureGrid}>{rows(google).map((r,i) => <article key={r.image} className={css.featureCard}><div><span className={css.featureIndex}>0{i+1}</span><h3>{r.title}</h3><p>{r.text}</p></div><figure className={css.realCapture}><a href={img(r.image)} aria-label={'Ampliar captura: '+r.title}><img src={img(r.image)} width={r.w} height={r.h} alt={r.alt} loading="lazy" /></a><figcaption>Captura del demo · Toca para ampliar</figcaption></figure></article>)}</div>
        <div className={css.inbox}><div><p className={css.eyebrow}>TU PANEL CONNECT</p><h3>Edita tu tarjeta y revisa tus contactos.</h3><p>Si activas el formulario, los mensajes que te dejen llegan a tu buzón privado. Compartir la tarjeta no obliga a nadie a llenar el formulario.</p></div><a className={css.ghost} href="/panel/connect">Abrir mi panel</a></div>
      </div>
    </section>

    <section id="video" className={css.video}><div className={css.inner}>
      <div><p className={css.eyebrow}>DEMO EN VIDEO</p><h2>Así la ve tu cliente.</h2><p>Mira cómo abre el enlace, pide una cita y guarda el contacto. Café La Ceiba es un negocio de ejemplo.</p></div>
      <video controls playsInline preload="none" poster={img('video.jpg')} width={1080} height={1920} aria-label="Demostración en video de Pichea Digital Card"><source src={img('demo.mp4')} type="video/mp4" /><track kind="captions" srcLang="es" label="Español" src={img('demo.vtt')} /></video>
    </div></section>

    <section className={css.steps}><div className={css.wrap}><p className={css.eyebrow}>CÓMO EMPIEZAS</p><h2>De tu negocio al celular.</h2><ol>{steps.map(([a,b],i)=><li key={a}><span>0{i+1}</span><h3>{a}</h3><p>{b}</p></li>)}</ol></div></section>

    {plans.length > 0 && <section className={css.plans} id="planes" aria-labelledby="plans-title"><div className={css.wrap}>
      <p className={css.eyebrow}>PLANES DIGITAL CARD</p><h2 id="plans-title">Una tarjeta o una para cada integrante.</h2><p>Solicita el plan. Confirmamos los detalles antes de cobrarte.</p>
      <ul>{plans.map(p => <li key={p.slug} data-featured={p.slug===individualConnectOffer.slug}>
        <h3>{p.label}</h3><p className={css.cardCount}>{cards(p)}</p>
        {p.slug===individualConnectOffer.slug ? <><p className={css.amount}>{usd.format(individualConnectOffer.annualCents/100)}<span> /año</span></p><p className={css.planNote}>O {usd.format(individualConnectOffer.monthlyCents/100)} al mes. El anual se paga de una vez.</p></> : <p className={css.amount}>{p.monthly_cents===null?'Cotización':<>{usd.format(p.monthly_cents/100)}<span> /mes</span></>}</p>}
        <a className={css.choose} data-connect-plan={p.slug} href={'?plan='+encodeURIComponent(p.slug)+'#inscribirme'}>{p.monthly_cents===null?'Pedir cotización':'Solicitar '+p.label}</a></li>)}</ul>
    </div></section>}

    <section className={css.extra} id="resenas-google"><div className={css.wrap}><div className={css.inbox}>
      <div><p className={css.eyebrow}>SERVICIO ADICIONAL · PAGO ÚNICO</p><h2>Paquete de reseñas de Google.</h2><p>Enlace de reseñas, QR, arte digital para tu mostrador y un mensaje para compartir. No incluye impresión ni garantiza una cantidad de reseñas.</p></div>
      <a className={css.ghost} href={'https://wa.me/'+WHATSAPP_NUMBER+'?text='+encodeURIComponent('Hola, quiero solicitar el paquete de reseñas de Google para mi negocio.')}>Consultar por WhatsApp</a>
    </div></div></section>

    <section className={css.join} id="contacto"><div className={css.wrap}><div className={css.inbox}>
      <div><p className={css.eyebrow}>HABLEMOS</p><h2>¿Tienes preguntas antes de solicitar?</h2><p>Te orientamos sobre tu tarjeta, las opciones para equipos y cómo activarla.</p></div>
      <div className={css.actions}><a className={css.ghost} href={phoneHref}>Llamar</a><a className={css.ghost} href={whatsapp}>WhatsApp</a><a href="/panel/connect">Mi panel</a></div>
    </div></div></section>
    <section className={css.faq}><p className={css.eyebrow}>PREGUNTAS FRECUENTES</p><h2>Antes de pedir la tuya.</h2>{faq(google).map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
    <footer className={css.footer}><div className={css.wrap}><span>Digital Card · Un producto de Pichea</span><a href="/">Ir a Pichea</a><a href="/privacidad">Privacidad</a></div></footer>
    <div className={css.mobileBar}><a href={phoneHref}>Llamar</a><a className={css.primary} href="#inscribirme">Quiero mi tarjeta</a></div>
  </div>;
}
