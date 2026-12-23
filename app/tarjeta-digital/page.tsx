import type { Metadata } from 'next';
import { db } from '@/lib/auth';
import { WHATSAPP_NUMBER } from '@/lib/config';
import { publicUrl } from '@/lib/public-sections';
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
const rows = [
  { image: 'marca.webp', w: 600, h: 772, alt: 'Editor de Pichea con el logo, el color y la franja de la tarjeta', title: 'Se ve como tu negocio', text: 'Sube tu logo y escoge tu color o una foto del local. Ves la tarjeta cambiar mientras la haces, y el diseño sale en las de todo tu equipo.' },
  { image: 'botones.webp', w: 600, h: 772, alt: 'Tarjeta digital con botones para agendar cita, guardar contacto, WhatsApp y llamar', title: 'Un toque y ya te contactaron', text: 'WhatsApp, llamada, email, menú, redes y un botón de cita con el texto que tú quieras, en español y en inglés.' },
  { image: 'wallet.webp', w: 600, h: 772, alt: 'Pase de Apple Wallet con el nombre, el logo y el código QR', title: 'Guardada en Apple Wallet', text: 'En iPhone, tu cliente la guarda junto a sus tarjetas y boletos. Tu nombre y tu QR quedan a la mano.' },
];
const steps = [['Nos escribes', 'Llenas el formulario y te ayudamos a escoger el plan.'], ['La diseñas', 'Pones tu logo, tu color, tus datos y tus enlaces.'], ['La compartes', 'Por enlace, por WhatsApp o con el código QR en tu local, tu guagua o tu uniforme.']];
const faq = [
  ['¿Funciona en Android?', 'Sí. La tarjeta es un enlace que abre en cualquier teléfono. Lo único que es solo para iPhone es guardarla en Apple Wallet.'],
  ['¿Mi cliente tiene que bajar una app?', 'No. Escanea el código o abre el enlace, y ya.'],
  ['¿Y si cambio de número o de puesto?', 'Lo cambias en tu panel. El enlace y el código QR siguen siendo los mismos, así que lo que ya imprimiste sirve. Quien la tenga en Apple Wallet debe añadirla otra vez para ver los datos nuevos ahí.'],
  ['¿Cómo funcionan las citas?', 'El botón puede abrir tus reservas de Pichea o el sistema de citas que ya usas.'],
  ['¿Cómo pago?', 'Por ahora activamos los planes contigo, sin compra en línea. Te contactamos después de que envíes el formulario.'],
];

export default async function TarjetaDigital() {
  const { data } = await db()?.from('connect_plans').select('slug,label,max_active_cards,monthly_cents').eq('visible', true).order('sort_order') ?? { data: null };
  const plans = (data ?? []) as Plan[], priced = plans.filter(p => p.monthly_cents !== null), from = priced.length ? Math.min(...priced.map(p => p.monthly_cents!)) : null;
  const cards = (p: Plan) => p.max_active_cards === null ? 'Equipos grandes' : p.max_active_cards === 1 ? '1 tarjeta' : 'Hasta ' + p.max_active_cards + ' tarjetas';
  const whatsapp = 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent('Hola, quiero una tarjeta digital para mi negocio.');
  return <div className={css.page}>
    <section className={css.hero}><div className={css.inner}>
      <div className={css.copy}><h1>Tu tarjeta de negocio, en el celular de tus clientes</h1>
        <p>Con tu logo, tu WhatsApp, tus citas y tu código QR. Y en iPhone, guardada en Apple Wallet.</p>
        <div className={css.actions}><a className={css.primary} href="#inscribirme">Quiero mi tarjeta</a><a className={css.ghost} href="#video">Ver el video</a></div>
        {from !== null && <p className={css.price}>Planes desde {usd.format(from / 100)} al mes</p>}</div>
      <img className={css.shot} src={img('portada.webp')} width={1000} height={960} alt="La tarjeta digital abierta en un teléfono y guardada en Apple Wallet" fetchPriority="high" />
    </div></section>
    <section id="video" className={css.video}><div className={css.inner}>
      <div><h2>Mírala funcionando</h2><p>En menos de un minuto: cómo se ve, cómo la abre tu cliente y cómo se guarda en Wallet.</p><p className={css.small}>Café La Ceiba es un negocio de ejemplo.</p></div>
      <video controls playsInline preload="none" poster={img('video.jpg')} width={1080} height={1920}><source src={img('demo.mp4')} type="video/mp4" /><track kind="captions" srcLang="es" label="Español" src={img('demo.vtt')} /></video>
    </div></section>
    <div className={css.rows}>{rows.map(r => <section key={r.image} className={css.row}><img src={img(r.image)} width={r.w} height={r.h} alt={r.alt} loading="lazy" /><div><h2>{r.title}</h2><p>{r.text}</p></div></section>)}</div>
    <section className={css.steps}><div className={css.inner}><h2>Cómo empiezas</h2><ol>{steps.map(([a, b]) => <li key={a}><h3>{a}</h3><p>{b}</p></li>)}</ol></div></section>
    {plans.length > 0 && <section className={css.plans} id="planes"><h2>Planes</h2><p>Todos incluyen tu marca, el botón de cita, el código QR y Apple Wallet.</p>
      <ul>{plans.map(p => <li key={p.slug}><h3>{p.label}</h3><p className={css.amount}>{p.monthly_cents === null ? 'Cotización' : <>{usd.format(p.monthly_cents / 100)}<span> al mes</span></>}</p><p>{cards(p)}</p></li>)}</ul></section>}
    <section className={css.join} id="inscribirme"><div className={css.inner}><div><h2>Haz tu tarjeta</h2><p>Déjanos tus datos y te ayudamos a tenerla lista.</p><p><a href={whatsapp}>O escríbenos por WhatsApp</a></p></div>
      <LeadForm whatsapp={whatsapp} plans={plans.map(p => ({ slug: p.slug, label: p.label + ' · ' + cards(p) }))} /></div></section>
    <section className={css.faq}><h2>Preguntas</h2>{faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
  </div>;
}
