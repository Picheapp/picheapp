import { notFound } from 'next/navigation';
import { cleanLink, formatPhone } from '@/lib/connect-card';
import { findCard, safeEmail, safeLinks } from '@/lib/connect-server';
import { walletSigning } from '@/lib/digital-wallet';
import WalletLink from '@/components/WalletLink';
import styles from './card.module.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'PICHEA Connect', robots: { index: false, follow: false } };

export default async function Profile({params}: {params: Promise<{business:string;person:string}>}) {
  const card=await findCard(await params);
  if (!card) notFound();
  const photo=card.photo_url && cleanLink(card.photo_url), logo=card.company_photo && cleanLink(card.company_photo);
  const phone=card.work_phone && formatPhone(card.work_phone), wa=card.work_whatsapp && formatPhone(card.work_whatsapp);
  const email=card.work_email && safeEmail(card.work_email);
  const links=safeLinks(card.quick_links), file='/connect/c/'+card.id;
  return <section className={styles.page} aria-labelledby="connect-name">
    <div className={styles.card}>
      <header className={styles.hero}>
        <div className={styles.brand}>{logo && <img src={logo} alt="" width={28} height={28} referrerPolicy="no-referrer" />}<span>{card.company}</span></div>
        {photo ? <img className={styles.avatar} src={photo} alt="" width={92} height={92} referrerPolicy="no-referrer" /> :
          <div className={styles.avatar} aria-hidden="true">{card.name.trim()[0]?.toUpperCase()}</div>}
        <h1 id="connect-name">{card.name}</h1>
        <p>{[card.job_title,card.department].filter(Boolean).join(' · ') || card.company}</p>
      </header>
      <nav aria-label="Contacto y enlaces" className={styles.links}>
        <a className={styles.primary} href={file+'/contact.vcf'}>Guardar contacto</a>
        {walletSigning() && <WalletLink href={file+'/digital-card.pkpass'} className={styles.wallet} />}
        {wa && <a href={'https://wa.me/'+wa.slice(1)} rel="noreferrer">WhatsApp</a>}
        {phone && <a href={'tel:'+phone}>Llamar</a>}
        {email && <a href={'mailto:'+encodeURIComponent(email).replace('%40','@')}>Correo electrónico</a>}
        {links.map((link,i)=><a href={link.href} key={link.href+String(i)} rel="noreferrer">{link.label}</a>)}
        <a href={'/negocio/'+encodeURIComponent(card.listing_id)}>Ver negocio en Pichea</a>
      </nav>
      <div className={styles.qr}>
        <img src={file+'/qr?format=png'} alt="Código QR para abrir esta tarjeta" width={132} height={132} />
        <div><b>Comparte esta tarjeta</b><p>Escanea el QR o usa una tarjeta NFC compatible.</p><a href={file+'/qr?format=png&download=1'}>PNG</a><a href={file+'/qr?format=svg&download=1'}>SVG</a></div>
      </div>
      <footer>💳 PICHEA Connect</footer>
    </div>
  </section>;
}
