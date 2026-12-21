import type { Metadata } from 'next';
import Icon, { type IconName } from '@/components/Icon';
import { WHATSAPP_NUMBER } from '@/lib/config';
import { STORE_LINKS } from '@/lib/download-ribbon';
import { pressArchive } from '@/lib/press-archive';
import { publicUrl } from '@/lib/public-sections';
import styles from './links.module.css';

const description = 'Los enlaces oficiales de Pichea App en un solo lugar: mapa, registro, contacto, redes y prensa.';
export const metadata: Metadata = {
  title: 'Pichea Connect | Enlaces oficiales',
  description,
  alternates: { canonical: publicUrl('/links') },
  openGraph: { title: 'Pichea Connect', description, url: publicUrl('/links'), type: 'website', images: [{ url: publicUrl('/logo-192.png'), alt: 'Pichea' }] },
};

const email = 'picheapp@gmail.com';
type Card = { label: string; href: string; icon: IconName; detail?: string };
const sections: { title: string; cards: Card[] }[] = [
  { title: 'Empieza en Pichea', cards: [
    { label: 'Registra tu negocio', detail: 'Crea la ficha de tu negocio', href: '/publicar', icon: 'bag' },
    { label: 'Regístrate como usuario', detail: 'Crea tu cuenta personal', href: '/entrar?tipo=usuario&modo=registro', icon: 'user' },
    { label: 'Mapa de negocios', detail: 'Encuentra negocios cerca de ti', href: '/mapa', icon: 'pin' },
    { label: 'Pichea Noticias', href: '/noticias', icon: 'grid' },
  ] },
  { title: 'Contacto y redes', cards: [
    { label: 'Instagram', detail: '@pichea.pr', href: 'https://www.instagram.com/pichea.pr/', icon: 'heart' },
    { label: 'Facebook', detail: 'Pichea App', href: 'https://www.facebook.com/picheapp', icon: 'globe' },
    { label: 'Correo electrónico', detail: email, href: 'mailto:' + email, icon: 'chat' },
    { label: 'Teléfono de contacto', detail: '939-649-3930', href: 'tel:+' + WHATSAPP_NUMBER, icon: 'phone' },
    { label: 'WhatsApp', href: 'https://wa.me/' + WHATSAPP_NUMBER, icon: 'chat' },
  ] },
  { title: 'Prensa y entrevistas', cards: [
    { label: 'Solicita una entrevista', detail: 'Comunícate con el equipo de Pichea', href: 'mailto:' + email + '?subject=' + encodeURIComponent('Solicitud de entrevista | Pichea App'), icon: 'chat' },
    { label: 'Sala de prensa', detail: 'Reportajes y comunicados', href: '/prensa', icon: 'grid' },
    ...pressArchive.filter(item => item.kind !== 'comunicado').map((item): Card => ({ label: item.outlet, detail: item.title, href: item.url, icon: 'globe' })),
  ] },
  { title: 'Descarga Pichea', cards: [
    { label: 'App Store', href: STORE_LINKS.apple, icon: 'bag' },
    { label: 'Google Play', href: STORE_LINKS.google, icon: 'bag' },
  ] },
];

export default function PicheaLinks() {
  return <div className={styles.page}>
    <header className={styles.hero}>
      <img src="/logo-192.png" width={76} height={76} alt="" />
      <p>ENLACES OFICIALES</p>
      <h1>Pichea Connect</h1>
      <p>Explora Puerto Rico, conecta con Pichea y descubre lo que han contado de nosotros.</p>
    </header>
    <div className={styles.sections}>
      {sections.map(({ title, cards }) => <section key={title}>
        <h2>{title}</h2>
        <ul>{cards.map(({ href, label, detail, icon }) => <li key={href}><a href={href}>
          <span className={styles.icon} aria-hidden="true"><Icon name={icon} size={19} /></span>
          <span className={styles.label}><strong>{label}</strong>{detail && <span>{detail}</span>}</span>
          <Icon name="chevron" size={17} />
        </a></li>)}</ul>
      </section>)}
    </div>
  </div>;
}
