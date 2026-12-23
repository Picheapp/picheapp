import type { Service } from '@/lib/db';
import { money } from '@/lib/auth';
import Icon from '@/components/Icon';
import profile from './profile.module.css';
import styles from './service-catalog.module.css';

export default function ServiceCatalog({ services, menu, bookable }: { services: Service[]; menu: boolean; bookable: boolean }) {
  const items = services.filter(s => s && typeof s.name === 'string' && s.name.trim());
  if (!items.length) return null;
  return <section id="servicios" className={`${profile.block} ${styles.catalog}`} aria-labelledby="service-catalog-title">
    <div className={profile.blockHead}>
      <span className={profile.blockIcon}><Icon name={menu ? 'bag' : 'grid'} size={22} /></span>
      <div><h2 id="service-catalog-title">{menu ? 'Menú y precios' : 'Servicios y precios'}</h2>
        <p>{menu ? 'Lo que ofrece este negocio' : 'Compara opciones antes de reservar'}</p></div>
    </div>
    <ul className={styles.items}>
      {items.map((item,i)=><li key={i} className={styles.item}>
        <div><h3>{item.name}</h3>
          {item.duration && <span className={styles.duration}>{item.duration}</span>}
          {item.description && <p>{item.description}</p>}
        </div>
        <span className={styles.price}>{item.price != null && Number.isFinite(Number(item.price)) && Number(item.price) >= 0 ? money(Number(item.price)) : 'Consultar'}</span>
      </li>)}
    </ul>
    {bookable && <a className={styles.cta} data-track="booking" href="#informacion">Ver disponibilidad <Icon name="chevron" size={16} /></a>}
  </section>;
}
