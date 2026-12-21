import Link from 'next/link';
import { initials } from '@/components/ListingCard';
import BusinessTabs from './BusinessTabs';
import styles from './branded-booking.module.css';
import type { ComponentProps } from 'react';

export default function BrandedBooking({name,town,id,description,photo,error,props}:{
  name:string;
  town:string;
  id:string;
  description?:string|null;
  photo?:string|null;
  error?:string;
  props:ComponentProps<typeof BusinessTabs>;
}) {
  const safePhoto = typeof photo === 'string' && /^https:\/\//i.test(photo) ? photo : null;
  return <section className={styles.brand} data-pichea-booking-brand aria-labelledby="brand-booking-title">
    <header className={styles.hero}>
      <div className={styles.logo} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {safePhoto ? <img src={safePhoto} alt="" referrerPolicy="no-referrer" /> : initials(name)}
      </div>
      <div><p>RESERVAS{town ? ' · '+town : ''}</p><h1 id="brand-booking-title">{name}</h1></div>
    </header>
    <div className={styles.info}>
      <h2>Solicita tu reserva</h2>
      <p>Escoge la fecha y envía la solicitud. El negocio la recibe en su panel de Pichea.</p>
      {description && <p>{description}</p>}
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </div>
    <BusinessTabs {...props} branded />
    <footer className={styles.footer}><Link href={`/negocio/${encodeURIComponent(id)}`}>Ver ficha completa</Link><span>Reservas operadas por Pichea</span></footer>
  </section>;
}
