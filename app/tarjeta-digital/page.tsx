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
const description = 'Una tarjeta digital para tu negocio en Puerto Rico. Reúne tu WhatsApp, citas, redes y menú en un enlace que puedes compartir con un código QR.';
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
  { image: 'wallet.webp', w: 720, h: 900, alt: 'Pase de Apple Wallet con el nombre, el logo y el código QR', title: google ? 'Guardada en el Wallet del teléfono' : 'Guardada en Apple Wallet', text: (google ? 'Tu cliente la guarda en Apple Wallet si tiene iPhone, o en la Billetera de Google si tiene Android, junto a sus tarjetas y boletos.' : 'En iPhone, tu cliente la guarda junto a sus tarjetas y boletos.') + ' Puedes poner tu cara, tu logo o los dos, y quitarlos cuando quieras.' },
];
const steps = [['Nos escribes', 'Llenas el formulario y te ayudamos a escoger el plan.'], ['La diseñas', 'Pones tus fotos, tu color, tus datos y tus enlaces.'], ['La compartes', 'Por enlace, por WhatsApp o con el código QR en tu local, tu guagua o tu uniforme.']];
const faq = (google: boolean) => [
  ['¿Funciona en Android?', google ? 'Sí. La tarjeta es un enlace que abre en cualquier teléfono, y en Android se guarda en la Billetera de Google.' : 'Sí. La tarjeta es un enlace que abre en cualquier teléfono. Apple Wallet es solo para iPhone.'],
  ['¿Mi cliente tiene que bajar una app?', 'No. Escanea el código o abre el enlace, y ya.'],
  ['¿Y si cambio de número o de puesto?', 'Lo cambias en tu panel. El enlace y el código QR siguen siendo los mismos, así que lo que ya imprimiste sirve. ' + (google ? 'Quien la tenga en Apple Wallet o en la Billetera de Google debe añadirla otra vez para ver los datos nuevos ahí.' : 'Quien la tenga en Apple Wallet debe añadirla otra vez para ver los datos nuevos ahí.')],
  ['¿Cómo funcionan las citas?', 'Tu tarjeta trae su propio calendario: escoges tus días y tu horario, y tu cliente pide la hora. Tú la confirmas. Si ya usas otro sistema de citas, el botón puede abrir ese.'],
  ['¿Cómo pago?', 'Por ahora activamos los planes contigo, sin compra en línea. Te contactamos después de que envíes el formulario.'],
];

export default async function TarjetaDigital() {
  const { data } = await db()?.from('connect_plans').select('slug,label,max_active_cards,monthly_cents').eq('visible', true).order('sort_order') ?? { data: null };
  const google = Boolean(googleWallet());
  const plans = (data ?? []) as Plan[], priced = plans.filter(p => p.monthly_cents !== null), from = priced.length ? Math.min(...priced.map(p => p.monthly_cents!)) : null;
  const cards = (p: Plan) => p.max_active_cards === null ? 'Equipos grandes' : p.max_active_cards === 1 ? '1 tarjeta' : 'Hasta ' + p.max_active_cards + ' tarjetas';
  const whatsapp = 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent('Hola, quiero una tarjeta digital para mi negocio.');
  return <div className={css.page}>
    <section className={css.hero}><div className={css.inner}><Demo google={google}>
      <span className={css.eyebrow}>PICHEA CONNECT · TARJETA DIGITAL</span>
      <h1>Tu negocio completo en un solo enlace</h1>
      <p>Deja que tus clientes vean tu menú, te escriban por WhatsApp y pidan una cita desde la misma tarjeta. Compártela por enlace o con tu código QR.</p>
      <div className={css.actions}><a className={css.primary} href="#inscribirme">Quiero mi tarjeta</a><a className={css.ghost} href="#ejemplo">Probar una tarjeta</a></div>
      <ul className={css.benefits} aria-label="Lo que puedes compartir"><li>WhatsApp</li><li>Citas</li><li>Menú y enlaces</li><li>Código QR</li></ul>
      {from !== null && <p className={css.price}>Planes desde {usd.format(from / 100)} al mes</p>}
    </Demo></div></section>
    <section id="video" className={css.video}><div className={css.inner}>
      <div><span className={css.eyebrow}>DEL QR A LA CITA</span><h2>Mira cómo se usa</h2><p>Así la abre tu cliente, te escribe y pide una cita. También verás cómo cambiar tus enlaces desde el panel.</p><p className={css.small}>Café La Ceiba es un negocio de ejemplo.</p><div className={css.actions}><a className={css.outlineLight} href="#ejemplo">Abrir el ejemplo interactivo</a></div></div>
      <video controls playsInline preload="none" poster={img('pichea-digital-card-poster.webp')} width={720} height={1280}><source src={img('pichea-digital-card-site.mp4')} type="video/mp4" /><track kind="captions" srcLang="es" label="Español" src={img('pichea-digital-card-es.vtt')} /></video>
    </div></section>
    <div className={css.rows}>{rows(google).map((r, i) => <section key={r.image} className={css.row} aria-labelledby={'feature-' + i}><img src={img(r.image)} width={r.w} height={r.h} alt={r.alt} loading="lazy" /><div><span className={css.eyebrow}>{['CITAS', 'ENLACES RÁPIDOS', 'TU MARCA', 'CARTERA DIGITAL'][i]}</span><h2 id={'feature-' + i}>{r.title}</h2><p>{r.text}</p>{r.image === 'wallet.webp' && <p className={css.small}>Vista de ejemplo en Apple Wallet.</p>}</div></section>)}</div>
    <section className={css.steps}><div className={css.inner}><h2>Cómo empiezas</h2><ol>{steps.map(([a, b]) => <li key={a}><h3>{a}</h3><p>{b}</p></li>)}</ol></div></section>
    {plans.length > 0 && <section className={css.plans} id="planes"><h2>Planes</h2><p>Todos incluyen tu marca, el botón de cita, el código QR y {google ? 'el Wallet de iPhone y Android' : 'Apple Wallet'}.</p>
      <ul>{plans.map(p => <li key={p.slug}><h3>{p.label}</h3><p className={css.amount}>{p.monthly_cents === null ? 'Cotización' : <>{usd.format(p.monthly_cents / 100)}<span> al mes</span></>}</p><p>{cards(p)}</p></li>)}</ul></section>}
    <section className={css.join} id="inscribirme"><div className={css.inner}><div><h2>Haz tu tarjeta</h2><p>Déjanos tus datos y te ayudamos a tenerla lista.</p><p><a href={whatsapp}>O escríbenos por WhatsApp</a></p></div>
      <LeadForm whatsapp={whatsapp} plans={plans.map(p => ({ slug: p.slug, label: p.label + ' · ' + cards(p) }))} /></div></section>
    <section className={css.faq}><h2>Preguntas</h2>{faq(google).map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
  </div>;
}
