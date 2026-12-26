import { individualConnectOffer, publicConnectExtraCents, publicConnectMonthlyCents } from '@/lib/connect-public-pricing';
import type { Metadata } from 'next';
import { db } from '@/lib/auth';
import { googleWallet } from '@/lib/google-wallet';
import { WHATSAPP_NUMBER } from '@/lib/config';
import { publicUrl } from '@/lib/public-sections';
import Demo from './Demo';
import LeadForm from './LeadForm';
import css from './tarjeta.module.css';

export const revalidate = 300;
const title = 'Tarjeta digital para tu negocio | PICHEA Connect';
const description = 'Tu tarjeta de presentación en el celular, con tu logo, WhatsApp, citas, código QR y Apple Wallet. Para negocios en Puerto Rico.';
export const metadata: Metadata = {
  title, description, alternates: { canonical: publicUrl('/tarjeta-digital') },
  openGraph: { title, description, url: publicUrl('/tarjeta-digital'), type: 'website', images: [{ url: publicUrl('/tarjeta-digital/portada.jpg'), width: 1200, height: 630, alt: 'Tarjeta digital de PICHEA Connect' }] },
};
type Plan = { slug: string; label: string; max_active_cards: number | null; monthly_cents: number | null };
const usd = new Intl.NumberFormat('es-PR', { style: 'currency', currency: 'USD' });
const img = (n: string) => '/tarjeta-digital/' + n;
// Google Wallet solo se menciona cuando está prendido en Vercel.
const rows = (google: boolean) => [
  { image: 'cita.webp', w: 720, h: 900, alt: 'Calendario de la tarjeta con los días y las horas disponibles', title: 'Escogen la fecha de su cita ahí mismo', text: 'Tú pones los días, el horario y cuánto dura. Tu cliente ve las horas libres, escoge una y te llega el aviso. El botón dice lo que tú quieras, en español y en inglés.' },
  { image: 'enlaces.webp', w: 720, h: 900, alt: 'Tarjeta digital con el menú, las órdenes, las redes y el botón de guardar contacto', title: 'Todos tus enlaces en uno', text: 'Menú, órdenes, redes, página y videos de YouTube que se ven dentro de la tarjeta. Los ordenas, destacas o apagas cuando quieras. Es el único enlace que necesitas en tu bio.' },
  { image: 'editor.webp', w: 720, h: 900, alt: 'Editor de Pichea con la foto de portada, la foto de perfil y los enlaces', title: 'La cambias desde tu teléfono', text: 'Portada, foto de perfil, colores, botones y fondo. Ves la tarjeta mientras la editas, y también cuántas personas la visitaron y qué tocaron.' },
  { image: 'wallet.webp', w: 720, h: 900, alt: 'Pase de Apple Wallet con el nombre, el logo y el código QR', title: google ? 'Guardada en el Wallet del teléfono' : 'Guardada en Apple Wallet', text: 'Desde Connect, guarda tu propio pase en ' + (google ? 'Apple Wallet o Google Wallet' : 'Apple Wallet') + ' y muestra el QR. Tus clientes abren la tarjeta en el navegador y guardan tus datos en sus contactos.' },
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
  const whatsapp = 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent('Hola, quiero una tarjeta digital para mi negocio.');
  return <div className={css.page} data-digital-card-landing>
    <header className={css.productHeader}>
      <a href="/" className={css.productBrand}><img src="/logo-192.png" width={36} height={36} alt="" /><span><strong>Digital Card</strong><small>por Pichea</small></span></a>
      <a className={css.call} href="tel:+19396493930"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72l.5 3a2 2 0 0 1-.45 1.82L7.91 9.8a16 16 0 0 0 6 6l1.26-1.25a2 2 0 0 1 1.82-.45l3 .5A2 2 0 0 1 22 16.92Z"/></svg>Llamar</a>
    </header>
    <section className={css.hero}><div className={css.inner}><Demo google={google}>
      <p className={css.eyebrow}>HECHA PARA NEGOCIOS EN PUERTO RICO</p>
      <h1><span className={css.desktopCopy}>Tu negocio completo en un solo enlace</span><span className={css.mobileCopy}>Tu tarjeta de negocio <em>digital.</em></span></h1>
      <p className={css.desktopCopy}>Tarjeta digital con tus fotos, tu WhatsApp, tus citas y tus redes. La compartes con un código QR.</p>
      <p className={css.mobileCopy}>Comparte tu contacto, WhatsApp y enlaces con un QR. Tu cliente no tiene que bajar un app.</p>
      <div className={css.actions}><a className={css.primary} href="#inscribirme">Quiero mi tarjeta</a><a className={css.ghost} href="#video">Ver el video</a>{plans.length>0 && <a className={css.ghost} href="#planes">Ver planes</a>}</div>
      <p className={css.mobilePrice}>Individual: {usd.format(individualConnectOffer.monthlyCents / 100)}/mes <span aria-hidden="true">·</span> {usd.format(individualConnectOffer.annualCents / 100)}/año</p>
      {from !== null && <p className={css.price}>Planes desde {usd.format(from / 100)} al mes{individualIsEntry && <> o {usd.format(individualConnectOffer.annualCents / 100)} al año</>}</p>}
    </Demo></div></section>
    <section id="video" className={css.video}><div className={css.inner}>
      <div><h2>Mírala funcionando</h2><p>En menos de un minuto: tu cliente escanea tu código, te llama o te escribe, pide cita y guarda tu contacto. Y también sirve para todo tu equipo.</p><p className={css.small}>Café La Ceiba es un negocio de ejemplo.</p></div>
      <video controls playsInline preload="none" poster={img('tarjeta-video.jpg')} width={720} height={1280}><source src={img('tarjeta-video.mp4')} type="video/mp4" /></video>
    </div></section>
    <div className={css.rows}>{rows(google).map(r => <section key={r.image} className={css.row}><img src={img(r.image)} width={r.w} height={r.h} alt={r.alt} loading="lazy" /><div><h2>{r.title}</h2><p>{r.text}</p></div></section>)}</div>
    <section className={css.steps}><div className={css.inner}><h2>Cómo empiezas</h2><ol>{steps.map(([a, b]) => <li key={a}><h3>{a}</h3><p>{b}</p></li>)}</ol></div></section>
    {plans.length > 0 && <section className={css.plans} id="planes"><h2>Planes</h2><p>Todos incluyen tu marca, el botón de cita, el código QR y {google ? 'el Wallet de iPhone y Android' : 'Apple Wallet'}.</p>
      <ul>{plans.map(p => { const m = publicConnectMonthlyCents(p), extra = publicConnectExtraCents(p.slug), ind = p.slug === individualConnectOffer.slug; return <li key={p.slug} className={ind ? css.planStar : undefined}>
        {ind && <span className={css.planBadge}>Para empezar</span>}
        <h3>{p.label}</h3>
        <p className={css.planCards}>{cards(p)}</p>
        <p className={m === null ? css.amount + ' ' + css.quote : css.amount}>{m === null ? <>Te cotizamos</> : <>{usd.format(m / 100)}<span>/mes</span></>}</p>
        <p className={css.planNote}>{ind ? <>o {usd.format(individualConnectOffer.annualCents / 100)} al año</> : extra !== null ? <>Tarjeta extra a {usd.format(extra / 100)}</> : <>Precio según tu equipo</>}</p>
        <a className={css.choose} data-connect-plan={p.slug} href={'?plan='+encodeURIComponent(p.slug)+'#inscribirme'}>{m === null ? 'Cotizar' : 'Elegir'}</a>
      </li>; })}</ul></section>}
    <section className={css.join} id="inscribirme"><div className={css.inner}>
      <aside className={css.promoBanner} aria-labelledby="tarjeta-banner">
        <div className={css.promoMedia}><img className={css.promoCard} src={img('wallet.webp')} width={720} height={900} alt="Tarjeta digital de Pichea con el logo del negocio, el contacto y el código QR" loading="lazy" /></div>
        <div className={css.promoBody}>
          <p className={css.promoTag}>Para tu negocio o tu equipo de trabajo</p>
          <h2 id="tarjeta-banner">Tu tarjeta digital <span>a solo un clic</span></h2>
          <p>Tus clientes te llaman, te escriben por WhatsApp, piden cita y guardan tu contacto desde una sola tarjeta. Sin bajar un app y sin imprimir de nuevo.</p>
          <ul className={css.promoList}><li><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/></svg>Código QR</li><li><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.4A8.4 8.4 0 1 1 21 11.5z"/></svg>WhatsApp</li><li><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>Citas</li><li><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="14" rx="2"/><path d="M2 10h20M16 15h2"/></svg>{google ? 'Apple y Google Wallet' : 'Apple Wallet'}</li><li><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>Redes y menú</li><li><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/></svg>Equipos</li></ul>
          {from !== null && <p className={css.promoPrice}>Desde <strong>{usd.format(from / 100)}</strong> al mes</p>}
          <div className={css.promoActions}><a className={css.promoCta} href="#lead-form">Quiero mi tarjeta</a><a className={css.promoGhost} href="#video">Ver cómo funciona</a></div>
          <p className={css.promoSmall}>La cambias desde tu teléfono cuando quieras. El enlace y el QR siguen siendo los mismos.</p>
        </div>
      </aside>
      <div className={css.joinIntro}><h2>Haz tu tarjeta</h2><p>Llena tus datos en un minuto. Te escribimos por WhatsApp para activarla y no te cobramos nada al enviar.</p><div className={css.joinLinks}><a className={css.whats} href={whatsapp}>Escríbenos por WhatsApp</a><a className={css.light} href="/panel/connect">Ya tengo tarjeta · Abrir Connect</a></div></div>
      <LeadForm whatsapp={whatsapp} plans={plans.map(p => ({ slug: p.slug, label: p.label + ' · ' + cards(p) }))} /></div></section>
    <section className={css.faq}><h2>Preguntas</h2>{faq(google).map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
  </div>;
}
