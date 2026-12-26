import Link from 'next/link';
import { siteSections } from '@/lib/public-sections';
import { T } from './I18n';
import styles from './public-section-links.module.css';

export default function PublicSectionLinks({ eventsEnabled }: { eventsEnabled: boolean }) {
  return <section className="section" aria-labelledby="pichea-public-sections">
    <nav className={styles.links} aria-labelledby="pichea-public-sections">
      <h2 id="pichea-public-sections"><T es="Descubre Puerto Rico con Pichea" en="Discover Puerto Rico with Pichea" /></h2>
      <ul>{siteSections.filter(s=>eventsEnabled || s.path !== '/eventos').map(s=><li key={s.path}>
        <Link href={s.path} prefetch={false}><T es={s.es} en={s.en} /> <span aria-hidden="true">↗</span></Link>
      </li>)}</ul>
    </nav>
  </section>;
}
