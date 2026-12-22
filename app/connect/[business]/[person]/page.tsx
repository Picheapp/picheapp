import { notFound } from 'next/navigation';
import DigitalShare from '@/components/DigitalShare';
import { Exchange } from '@/components/DigitalContacts';
import { hasWallet } from '@/lib/digital-wallet';
import { cardLinks } from '@/lib/connect-server';
import { formatContact, cleanLink, formatPhone } from '@/lib/connect-card';
import { findCard, safeEmail, safeLinks } from '@/lib/connect-server';
import styles from './card.module.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Digital Card', robots: { index: false, follow: false } };

export default async function Profile({ params }: { params: Promise<{ business: string; person: string }> }) {
  const card = await findCard(await params);
  if (!card) notFound();
  const photo = card.photo_url && cleanLink(card.photo_url),
    logo = card.company_photo && cleanLink(card.company_photo);
  const phone = card.work_phone && formatPhone(card.work_phone),
    wa = card.work_whatsapp && formatPhone(card.work_whatsapp);
  const email = card.work_email && safeEmail(card.work_email);
  const links = safeLinks(card.quick_links),
    file = '/connect/c/' + card.id;
  const urls = cardLinks(card);
  const vcf = formatContact({
    name: card.name,
    company: card.company,
    role: card.job_title || undefined,
    department: card.department || undefined,
    email: email || undefined,
    telephone: phone || undefined,
    website: urls.profile,
  });
  return (
    <section className={styles.page} aria-labelledby="connect-name">
      <div className={styles.card}>
        <header
          className={styles.hero}
          style={{
            backgroundImage:
              'linear-gradient(#0005,#0005),linear-gradient(145deg,' + card.brand_color + ',#0b1537 85%)',
            textShadow: '0 1px 4px #0009',
          }}
        >
          <div className={styles.brand}>
            {logo && <img src={logo} alt="" width={28} height={28} referrerPolicy="no-referrer" />}
            <span>{card.company}</span>
          </div>
          {photo ? (
            <img
              className={styles.avatar}
              src={photo}
              alt=""
              width={92}
              height={92}
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className={styles.avatar} aria-hidden="true">
              {card.name.trim()[0]?.toUpperCase()}
            </div>
          )}
          <h1 id="connect-name">{card.name}</h1>
          <p>{[card.job_title, card.department].filter(Boolean).join(' · ') || card.company}</p>
        </header>
        <nav aria-label="Contacto y enlaces" className={styles.links}>
          <a className={styles.primary} href={file + '/contact.vcf'}>
            Guardar contacto
          </a>
          {hasWallet() && (
            <a style={{ background: '#08090b', color: 'white' }} href={file + '/wallet'}>
              Añadir a Apple Wallet
            </a>
          )}
          {wa && (
            <a href={'https://wa.me/' + wa.slice(1)} rel="noreferrer">
              WhatsApp
            </a>
          )}
          {phone && <a href={'tel:' + phone}>Llamar</a>}
          {email && (
            <a href={'mailto:' + encodeURIComponent(email).replace('%40', '@')}>Correo electrónico</a>
          )}
          {links.map((link, i) => (
            <a href={link.href} key={link.href + String(i)} rel="noreferrer">
              {link.label}
            </a>
          ))}
          <a href={'/negocio/' + encodeURIComponent(card.listing_id)}>Ver negocio en Pichea</a>
        </nav>
        <Exchange card={card.id} company={card.company} />
        <DigitalShare name={card.name} url={urls.qr} nfc={urls.nfc} vcf={vcf} path={file} wallet={false} />
        <footer>Pichea · Digital Card</footer>
      </div>
    </section>
  );
}
