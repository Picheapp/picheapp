import { notFound } from 'next/navigation';
import CardView, { type CardData } from '@/components/connect/CardView';
import { emptyProfile } from '@/lib/connect-profile';
import styles from '../connect/[business]/[person]/card.module.css';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Tarjeta de prueba · Pichea', robots: { index: false, follow: false } };

// Solo en vista previa: la página pública de una tarjeta con datos de ejemplo, para revisar el diseño sin base de datos.
export default async function Page({ searchParams }: { searchParams: Promise<{ fondo?: string; links?: string }> }) {
  if (process.env.VERCEL_ENV === 'production') notFound();
  const sp = await searchParams, background = sp.fondo === 'dark' ? 'dark' : sp.fondo === 'color' ? 'color' : 'light';
  const links = sp.links === '1' ? [
    { id: 'web', label: 'Visita nuestra página', href: 'https://example.com', featured: true, on: true },
    { id: 'srv', label: 'Nuestros servicios', href: 'https://example.com/servicios', featured: false, on: true },
    { id: 'ig', label: 'Instagram', href: 'https://instagram.com/example', featured: false, on: true },
    { id: 'fb', label: 'Facebook', href: 'https://facebook.com/example', featured: false, on: true },
  ] : [];
  const card: CardData = {
    id: null, name: 'Johnny Mestre', role: 'Fundador y CEO', company: 'Pichea Marketing', logo: '/logo.png', avatar: null, cover: null, color: '#13264b',
    phone: '+17875550102', whatsapp: '+17875550102', email: 'hola@example.com', qr: '/tarjeta-digital/qr.svg', contact: '#', wallet: null, google: null, share: null, business: '#',
    booking: { es: 'Agendar cita', en: 'Book now', href: null, schedule: { days: [1, 2, 3, 4, 5], start_min: 540, end_min: 1020, slot_min: 60 } },
    profile: { ...emptyProfile, background, links },
  };
  return <div className={styles.page}>
    <CardView card={card} demo />
    <section className={styles.facts} aria-labelledby="demo-facts">
      <h2 id="demo-facts">Información del negocio</h2>
      <div><h3>Horario</h3><dl>{['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'].map(d => <div key={d}><dt>{d}</dt><dd>9:00 a. m. a 5:00 p. m.</dd></div>)}</dl></div>
      <div><h3>Ubicación</h3><p>San Juan</p><a href="#">Cómo llegar</a></div>
    </section>
    <div className={styles.home}><a href="/">Explorar Pichea</a></div>
  </div>;
}
