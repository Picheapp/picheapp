import type { Metadata } from 'next';
import Link from 'next/link';
import { getListings } from '@/lib/db';
import { caguasGuideItems, guidePaths } from '@/lib/editorial-guides';
import { acceptsPublicBookings } from '@/lib/public-booking';
import { publicUrl } from '@/lib/public-sections';
import { hasSupabase, SUPABASE_URL } from '@/lib/supabase/env';
import styles from '../guide.module.css';

export const revalidate = 900;
export const metadata: Metadata = {
  title: 'Restaurantes en Caguas, Puerto Rico — Pichea',
  description: 'Dónde comer en Caguas: consulta restaurantes del directorio y arma un plan para el Casco Urbano o el Jardín Botánico.',
  alternates: { canonical: publicUrl(guidePaths.caguas) },
};

const caguasRestaurants = '/buscar?categoria=restaurantes&municipio=caguas';

export default async function CaguasRestaurantsGuide() {
  const listings = hasSupabase ? await getListings({ category: 'restaurantes', town: 'Caguas', mergeDuplicates: true }) : [];
  const rows = caguasGuideItems(listings, SUPABASE_URL);

  return (
    <article className={styles.guide}>
      <nav aria-label="Ruta" className={styles.crumbs}>
        <Link href="/pueblo/caguas">Caguas</Link><span aria-current="page">Restaurantes</span>
      </nav>
      <header className={styles.hero}>
        <p className={styles.kicker}>Guía local · Caguas</p>
        <h1>Restaurantes en Caguas, Puerto Rico</h1>
        <p>¿Almuerzo después de un paseo por la Plaza Palmer o cena al salir del Jardín Botánico? Empieza por la dirección del restaurante y confirma el horario antes de salir.</p>
      </header>

      <section className={styles.section} aria-labelledby="plan-caguas">
        <h2 id="plan-caguas">Dos maneras de armar el plan</h2>
        <div className={styles.grid}>
          <div className={styles.item}>
            <small>Si vas a caminar</small>
            <h3>Casco Urbano y Plaza Palmer</h3>
            <p>Escoge primero qué quieres visitar y luego compara en el mapa las direcciones de los restaurantes. Si vas con un grupo, pregunta si tienen espacio para todos.</p>
            <a className={styles.action} href="https://caguas.gov.pr/desarrollo-cultural/">Lugares culturales del municipio</a>
          </div>
          <div className={styles.item}>
            <small>Si tienes otro punto de partida</small>
            <h3>Comida después del Jardín Botánico</h3>
            <p>Antes de escoger dónde comer, verifica la ruta desde el Jardín, el horario de la cocina y las opciones de estacionamiento con el restaurante.</p>
            <a className={styles.action} href="https://www.discoverpuertorico.com/es/profile/jardin-botanico-y-cultural-de-caguas-william-miranda-marin/7842">Información del Jardín Botánico</a>
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="restaurantes-caguas">
        <h2 id="restaurantes-caguas">Opciones del directorio</h2>
        <p>Estas fichas están publicadas en Pichea. La selección no es pagada y no confirma horarios ni mesas disponibles.</p>
        {rows.length ? <ul className={styles.grid}>
          {rows.map(item => {
            const bookable = acceptsPublicBookings(item);
            return <li key={item.id} className={styles.item}>
              {item.photo_url && <img src={item.photo_url} alt="" loading="lazy" decoding="async" />}
              <small>{item.type || 'Restaurante'}{item.verified ? ' · Verificado en Pichea' : ''}</small>
              <h3>{item.name}</h3>
              {item.address && <p>{item.address}</p>}
              <Link className={styles.action} href={`/negocio/${encodeURIComponent(item.id)}`}
                aria-label={(bookable ? 'Ver ficha y opciones de reserva: ' : 'Ver ficha: ') + item.name}>
                {bookable ? 'Ver ficha y opciones de reserva' : 'Ver ficha'}
              </Link>
            </li>;
          })}
        </ul> : <p>No hay fichas disponibles para esta selección ahora mismo. Puedes abrir la búsqueda para ver más opciones.</p>}
        <div className={styles.tags}>
          <Link className={styles.action} href={caguasRestaurants}>Ver todos los restaurantes en Caguas</Link>
          <Link className={styles.action} href={caguasRestaurants + '&ab=1'}>Buscar los que indican estar abiertos</Link>
          <Link className={styles.action} href={caguasRestaurants + '&r=1'}>Buscar con reservas habilitadas</Link>
        </div>
      </section>

      <nav className={styles.section} aria-labelledby="otras-guias">
        <h2 id="otras-guias">Más guías de Pichea</h2>
        <div className={styles.tags}>
          <Link className={styles.action} href={guidePaths.restaurants}>Dónde comer en San Juan</Link>
          <Link className={styles.action} href={guidePaths.weekend}>Eventos este fin de semana</Link>
        </div>
      </nav>
    </article>
  );
}
