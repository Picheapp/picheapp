import type { Metadata } from 'next';
import Icon, { type IconName } from '@/components/Icon';
import { WHATSAPP_NUMBER } from '@/lib/config';
import { STORE_LINKS } from '@/lib/download-ribbon';
import { pressArchive } from '@/lib/press-archive';
import { publicUrl } from '@/lib/public-sections';
import QRCode from 'qrcode';
import ShareProfile from './ShareProfile';
import styles from './links.module.css';

const description = 'Los enlaces oficiales de Pichea App en un solo lugar: mapa, registro, contacto, redes y prensa.';
export const metadata: Metadata = {
  title: 'Pichea Links | Enlaces oficiales',
  description,
  alternates: { canonical: publicUrl('/links') },
  openGraph: { title: 'Pichea Links', description, url: publicUrl('/links'), type: 'website', images: [{ url: publicUrl('/logo-192.png'), alt: 'Pichea' }] },
};

const email = 'picheapp@gmail.com';
type Card = { label: string; href: string; icon: IconName; detail?: string };
const sections: { title: string; cards: Card[] }[] = [
  { title: 'Empieza en Pichea', cards: [
    { label: 'Registra tu negocio', detail: 'Crea la ficha de tu negocio', href: '/publicar', icon: 'bag' },
    { label: 'Mapa de negocios', detail: 'Encuentra negocios cerca de ti', href: '/mapa', icon: 'pin' },
    { label: 'Regístrate como usuario', detail: 'Crea tu cuenta personal', href: '/entrar?tipo=usuario&modo=registro', icon: 'user' },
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
];

export default async function PicheaLinks() {
  const url = publicUrl('/links');
  const options = { margin: 4, errorCorrectionLevel: 'M' as const, color: { dark: '#111225ff', light: '#ffffffff' } };
  const [png, svgMarkup] = await Promise.all([
    QRCode.toDataURL(url, { ...options, width: 900 }),
    QRCode.toString(url, { ...options, type: 'svg' }),
  ]);
  const svg = 'data:image/svg+xml,' + encodeURIComponent(svgMarkup);

  return <div className={styles.page}>
    <header className={styles.hero}>
      <div className={styles.avatar}><img src="/logo-192.png" width={104} height={104} alt="Logo de Pichea" /></div>
      <h1>Pichea Links</h1>
      <p>Todos los enlaces oficiales de Pichea. En un solo lugar.</p>
      <figure className={styles.scan}>
        <div className={styles.qrFrame}><img src={svg} width={174} height={174} alt="Código QR para abrir Pichea Links" /></div>
        <figcaption>Escanea para abrir este perfil</figcaption>
      </figure>
      <ShareProfile url={url} png={png} svg={svg} />
      <nav className={styles.socials} aria-label="Redes y contacto">
        <a href="https://www.instagram.com/pichea.pr/" aria-label="Instagram"><svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.8" r="1" fill="currentColor" stroke="none"/></svg></a>
        <a href="https://www.facebook.com/picheapp" aria-label="Facebook"><svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="currentColor"><path d="M14 21v-8h2.7l.4-3H14V8c0-.9.3-1.5 1.6-1.5h1.7V3.8c-.3 0-1.4-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2H8v3h2.6v8z"/></svg></a>
        <a href={'https://wa.me/' + WHATSAPP_NUMBER} aria-label="WhatsApp"><Icon name="chat" size={21} /></a>
        <a href={'mailto:' + email} aria-label="Correo electrónico"><svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></svg></a>
      </nav>
    </header>
    <section className={styles.storeBlock} aria-labelledby="pichea-download-heading">
      <h2 id="pichea-download-heading">Descarga Pichea</h2>
      <p>Disponible para iPhone y Android.</p>
      <div className={styles.storeButtons}>
        <a href={STORE_LINKS.apple}>
          <img src="/store-badges/app-store-es.svg" alt="Descárgalo en el App Store" />
        </a>
        <a href={STORE_LINKS.google}>
          <img src="/store-badges/google-play-es.png" alt="Disponible en Google Play" />
        </a>
      </div>
    </section>
    <div className={styles.sections}>
      {sections.map(({ title, cards }) => <section key={title}>
        <h2>{title}</h2>
        <ul>{cards.map(({ href, label, detail, icon }) => <li key={href}><a href={href} className={href === '/publicar' || href === '/mapa' ? styles.featured : undefined}>
          <span className={styles.icon} aria-hidden="true"><Icon name={icon} size={19} /></span>
          <span className={styles.label}><strong>{label}</strong>{detail && <span>{detail}</span>}</span>
          <Icon name="chevron" size={17} />
        </a></li>)}</ul>
      </section>)}
    </div>
  </div>;
}
