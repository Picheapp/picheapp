import { notFound } from 'next/navigation';
import { cleanLink, formatPhone } from '@/lib/connect-card';
import { findCard, safeEmail, safeLinks } from '@/lib/connect-server';
import { walletSigning } from '@/lib/digital-wallet';
import { T } from '@/components/I18n';
import { bookingButton } from '@/lib/connect-booking';
import { palette } from '@/lib/connect-brand';
import { brandUrl, readBrand } from '@/lib/connect-brand-server';
import WalletLink from '@/components/WalletLink';
import styles from './card.module.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'PICHEA Connect', robots: { index: false, follow: false } };

export default async function Profile({params}: {params: Promise<{business:string;person:string}>}) {
  const card=await findCard(await params);
  if (!card) notFound();
  const photo=card.photo_url && cleanLink(card.photo_url), [row,booking]=await Promise.all([readBrand(card.listing_id),bookingButton(card.listing_id)]), brand=row?.allowed&&row.logo_path?row:null;
  const logo=brand?brandUrl(brand.logo_path):card.company_photo && cleanLink(card.company_photo), look=brand&&palette(brand.color);
  const phone=card.work_phone && formatPhone(card.work_phone), wa=card.work_whatsapp && formatPhone(card.work_whatsapp);
  const email=card.work_email && safeEmail(card.work_email);
  const links=safeLinks(card.quick_links), file='/connect/c/'+card.id;
  return <section className={styles.page} aria-labelledby="connect-name">
    <div className={styles.card}>
      <header className={styles.hero} style={look?{background:look.bg,color:look.fg}:undefined}>
        <div className={styles.brand}>{logo && <img src={logo} alt="" width={28} height={28} style={brand?{objectFit:'contain'}:undefined} referrerPolicy="no-referrer" />}<span>{card.company}</span></div>
        {photo ? <img className={styles.avatar} src={photo} alt="" width={92} height={92} referrerPolicy="no-referrer" /> :
          <div className={styles.avatar} aria-hidden="true" style={look?{background:look.end,color:look.fg}:undefined}>{card.name.trim()[0]?.toUpperCase()}</div>}
        <h1 id="connect-name" style={look?{color:look.fg}:undefined}>{card.name}</h1>
        <p style={look?{color:look.fg}:undefined}>{[card.job_title,card.department].filter(Boolean).join(' · ') || card.company}</p>
      </header>
      <nav aria-label="Contacto y enlaces" className={styles.links}>
        {booking && <a className={styles.book} href={booking.href} style={look?{background:look.bg,color:look.fg,borderColor:look.fg==='#000000'?'#142343':look.bg}:undefined}><T es={booking.es} en={booking.en}/></a>}
        <a className={styles.primary} href={file+'/contact.vcf'}><T es="Guardar contacto" en="Save contact"/></a>
        {walletSigning() && <WalletLink href={file+'/digital-card.pkpass'} className={styles.wallet} />}
        {wa && <a href={'https://wa.me/'+wa.slice(1)} rel="noreferrer">WhatsApp</a>}
        {phone && <a href={'tel:'+phone}><T es="Llamar" en="Call"/></a>}
        {email && <a href={'mailto:'+encodeURIComponent(email).replace('%40','@')}><T es="Correo electrónico" en="Email"/></a>}
        {links.map((link,i)=><a href={link.href} key={link.href+String(i)} rel="noreferrer">{link.label}</a>)}
        <a href={'/negocio/'+encodeURIComponent(card.listing_id)}><T es="Ver negocio en Pichea" en="View business on Pichea"/></a>
      </nav>
      <div className={styles.qr}>
        <img src={file+'/qr?format=png'} alt="Código QR para abrir esta tarjeta" width={210} height={210} />
        <div><b><T es="Escanea para abrir esta tarjeta" en="Scan to open this card"/></b><p><T es="También funciona con una tarjeta NFC." en="Also works with an NFC card."/></p><a href={file+'/qr?format=png&download=1'}>PNG</a><a href={file+'/qr?format=svg&download=1'}>SVG</a></div>
      </div>
      <footer>💳 PICHEA Connect</footer>
    </div>
  </section>;
}
