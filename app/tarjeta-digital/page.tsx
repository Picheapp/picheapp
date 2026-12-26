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
  return <div className={css.page}>
    <section className={css.hero}><div className={css.inner}><Demo google={google}>
      <h1>Tu negocio completo en un solo enlace</h1>
      <p>Tarjeta digital con tus fotos, tu WhatsApp, tus citas y tus redes. La compartes con un código QR.</p>
      <div className={css.actions}><a className={css.primary} href="#inscribirme">Quiero mi tarjeta</a><a className={css.ghost} href="#video">Ver el video</a>{plans.length>0 && <a className={css.ghost} href="#planes">Ver planes</a>}</div>
      {from !== null && <p className={css.price}>Planes desde {usd.format(from / 100)} al mes{individualIsEntry && <> o {usd.format(individualConnectOffer.annualCents / 100)} al año</>}</p>}
    </Demo></div></section>
    <section id="video" className={css.video}><div className={css.inner}>
      <div><h2>Mírala funcionando</h2><p>En 37 segundos: cómo la abre tu cliente, cómo pide una cita y cómo la cambias tú.</p><p className={css.small}>Café La Ceiba es un negocio de ejemplo.</p></div>
      <video controls playsInline preload="none" poster={img('video.jpg')} width={1080} height={1920}><source src={img('demo.mp4')} type="video/mp4" /><track kind="captions" srcLang="es" label="Español" src={img('demo.vtt')} /></video>
    </div></section>
    <div className={css.rows}>{rows(google).map(r => <section key={r.image} className={css.row}><img src={img(r.image)} width={r.w} height={r.h} alt={r.alt} loading="lazy" /><div><h2>{r.title}</h2><p>{r.text}</p></div></section>)}</div>
    <section className={css.steps}><div className={css.inner}><h2>Cómo empiezas</h2><ol>{steps.map(([a, b]) => <li key={a}><h3>{a}</h3><p>{b}</p></li>)}</ol></div></section>
    {plans.length > 0 && <section className={css.plans} id="planes"><h2>Planes</h2><p>Todos incluyen tu marca, el botón de cita, el código QR y {google ? 'el Wallet de iPhone y Android' : 'Apple Wallet'}.</p>
      <ul>{plans.map(p => <li key={p.slug}><h3>{p.label}</h3><p className={css.amount}>{p.slug === individualConnectOffer.slug ? <>{usd.format(individualConnectOffer.monthlyCents / 100)}<span> al mes</span><br />{usd.format(individualConnectOffer.annualCents / 100)}<span> al año</span></> : p.monthly_cents === null ? 'Cotización' : <>{usd.format(p.monthly_cents / 100)}<span> al mes</span></>}</p><p>{cards(p)}</p><a className={css.choose} data-connect-plan={p.slug} href={'?plan='+encodeURIComponent(p.slug)+'#inscribirme'}>{p.monthly_cents===null?'Pedir cotización':'Elegir '+p.label}</a></li>)}</ul></section>}
    <section className={css.join} id="inscribirme"><div className={css.inner}>
      <aside className={css.promoBanner} aria-labelledby="gratis2027">
        <div className={css.promoMedia}><img src={img('wallet.webp')} width={720} height={900} alt="Tarjeta digital de Pichea guardada en Apple Wallet con su código QR" loading="lazy" /></div>
        <div className={css.promoBody}>
          <p className={css.promoTag}>Solo para el grupo de WhatsApp</p>
          <h2 id="gratis2027">Tu tarjeta digital <span>1 año gratis</span></h2>
          <p>Si tu negocio es del grupo de WhatsApp de Pichea, pídela con el código <strong>GRATIS2027</strong>.</p>
          <ul className={css.promoList}><li><strong>2</strong> tarjetas</li><li><strong>1</strong> usuario adicional</li><li><strong>$0</strong> al pedirla</li></ul>
          <a className={css.promoCta} href="?cupon=GRATIS2027#inscribirme">Pedir mi año gratis</a>
          <p className={css.promoSmall}>Antes de activarla confirmamos que tu negocio es del grupo.</p>
        </div>
      </aside>
      <div className={css.joinIntro}><h2>Haz tu tarjeta</h2><p>Llena tus datos en un minuto. Te escribimos por WhatsApp para activarla y no te cobramos nada al enviar.</p><p className={css.joinNote}>¿Tienes otro código? Escríbelo en el formulario.</p><div className={css.joinLinks}><a className={css.whats} href={whatsapp}>Escríbenos por WhatsApp</a><a className={css.light} href="/panel/connect">Ya tengo tarjeta · Abrir Connect</a></div></div>
      <LeadForm whatsapp={whatsapp} plans={plans.map(p => ({ slug: p.slug, label: p.label + ' · ' + cards(p) }))} /></div></section>
    <section className={css.faq}><h2>Preguntas</h2>{faq(google).map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
  </div>;
}
