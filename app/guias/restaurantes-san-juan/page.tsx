import type { Metadata } from 'next';
import Link from 'next/link';
import { getListings } from '@/lib/db';
import { guidePaths, restaurantGuideItems } from '@/lib/editorial-guides';
import { siteUrl } from '@/lib/stripe';
import styles from '../guide.module.css';

export const revalidate = 900;
export const metadata: Metadata = {
  title: 'Restaurantes en San Juan, Puerto Rico — Pichea',
  description: 'Dónde comer en San Juan: explora fichas de restaurantes, confirma horarios y encuentra opciones con reservación.',
  alternates: { canonical: `${siteUrl()}${guidePaths.restaurants}` },
};

export default async function RestaurantsGuide() {
  const rows = restaurantGuideItems(await getListings({ category: 'restaurantes', mergeDuplicates: true }));
  return (
    <article className={styles.guide}>
      <nav aria-label="Ruta" className={styles.crumbs}><Link href="/pueblo/san-juan">San Juan</Link><span aria-current="page">Restaurantes</span></nav>
      <header className={styles.hero}>
        <p className={styles.kicker}>Guía local · San Juan</p>
        <h1>Restaurantes en San Juan, Puerto Rico</h1>
        <p>Decide primero en qué área quieres comer. Viejo San Juan es práctico si vas a caminar; Santurce si combinas cena y un show; y Condado si vas a estar cerca de la costa. Abre la ficha del negocio para confirmar dirección, horario y opciones de reserva.</p>
      </header>
      <section className={styles.section} aria-labelledby="restaurantes">
        <h2 id="restaurantes">Opciones del directorio</h2>
        <p>Mostramos primero fichas verificadas y con foto. La selección no es un ranking pagado ni implica disponibilidad para un día y hora específicos.</p>
        {rows.length ? <ul className={styles.grid}>
          {rows.map(item => (
            <li key={item.id} className={styles.item}>
              {item.photo_url && /^(https:\/\/|\/(?!\/))/.test(item.photo_url) && <img src={item.photo_url} alt="" loading="lazy" />}
              <small>{item.town}{item.verified ? ' · Verificado' : ''}</small>
              <h3>{item.name}</h3>
              {item.address && <p>{item.address}</p>}
              <Link className={styles.action} href={`/negocio/${encodeURIComponent(item.id)}`} aria-label={(item.bookable ? "Ver ficha y opciones de reserva: " : "Ver ficha: ") + item.name}>
                {item.bookable ? 'Ver ficha y opciones de reserva' : 'Ver ficha'}
              </Link>
            </li>
          ))}
        </ul> : <p>No hay fichas para mostrar en esta selección ahora mismo. Explora el directorio por categoría para ver más opciones.</p>}
      </section>
      <section className={styles.section} aria-labelledby="herramientas"><h2 id="herramientas">Afina la búsqueda</h2>
        <div className={styles.tags}>
          <Link className={styles.action} href="/buscar?q=restaurantes+en+San+Juan&ab=1">Abierto ahora en San Juan</Link>
          <Link className={styles.action} href="/buscar?q=restaurantes+en+San+Juan&r=1">Restaurantes con reservas</Link>
          <Link className={styles.action} href={guidePaths.weekend}>Eventos este fin de semana</Link>
          <Link className={styles.action} href={guidePaths.caguas}>Dónde comer en Caguas</Link>
        </div>
      </section>
    </article>
  );
}
