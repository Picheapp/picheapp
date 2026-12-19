import Link from 'next/link';
import { categories } from '@/lib/data';
import { T, Tx } from './I18n';
import CatIcon from './CatIcon';
import Icon from './Icon';
import './home-shortcuts.css';

const shapes = {
  map: 'M32 5C21 5 13 13 13 24c0 13 12 25 17 32q2 3 4 0c5-7 17-19 17-32C51 13 43 5 32 5Zm0 11a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z',
  radar: 'M32 6a24 24 0 1 0 0 48 24 24 0 0 0 0-48Zm0 6a18 18 0 1 1 0 36 18 18 0 0 1 0-36Zm0 6a12 12 0 1 0 0 24 12 12 0 0 0 0-24Zm0 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14Z',
  ticket: 'M10 16h44q4 0 4 4v5a7 7 0 0 0 0 14v5q0 4-4 4H10q-4 0-4-4v-5a7 7 0 0 0 0-14v-5q0-4 4-4Z',
  beach: 'M7 33C9 20 19 10 32 10s23 10 25 23q-6-5-12 0-6-5-12 0-6-5-12 0-7-5-14 0ZM29 34l5-1 5 18-5 2Zm-13 20h33q4 0 4 4H12q0-4 4-4Z',
  trip: 'M19 15v-3q0-7 7-7h12q7 0 7 7v3h5q5 0 5 5v31q0 5-5 5H14q-5 0-5-5V20q0-5 5-5Zm6 0h14v-3q0-1-1-1H26q-1 0-1 1Z',
  food: 'M13 7h4v13h4V7h4v13h4V7h4v17q0 7-7 9v21a3 3 0 0 1-6 0V33q-7-2-7-9Zm35 0q4-2 4 3v43a4 4 0 0 1-8 0V36h-7V25q0-13 11-18Z',
  key: 'M38 7a16 16 0 1 1-6 30L14 55H7v-9l18-18A16 16 0 0 1 38 7Zm2 8a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z',
  calendar: 'M12 14h5V9a3 3 0 0 1 6 0v5h17V9a3 3 0 0 1 6 0v5h5q6 0 6 6v30q0 6-6 6H12q-6 0-6-6V20q0-6 6-6Zm0 13v22h39V27Z',
  market: 'M20 21v-4a12 12 0 1 1 24 0v4h9l4 30q0 6-6 6H13q-6 0-6-6l4-30Zm6 0h12v-4a6 6 0 1 0-12 0Z',
  classifieds: 'M12 8h34q8 0 8 8v37H17q-9 0-9-8V12q0-4 4-4Zm5 12v7h15v-7Zm0 15v4h28v-4Zm0 8v4h28v-4Zm21-23v7h7v-7Z',
  offers: 'M8 12q0-5 5-5h20q4 0 7 3l15 15q5 5 0 10L35 55q-5 5-10 0L10 40q-3-3-3-7Zm13 2a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  services: 'M44 5q-12-1-16 9-3 7 0 13L8 47a7 7 0 0 0 10 10l20-20q8 3 14-1 9-6 7-16l-9 9-9-3-3-9 9-10Z',
  adventure: 'M6 51 24 16l10 19 9-25 15 41q1 4-3 4H9q-4 0-3-4Z',
} as const;

type IconName = keyof typeof shapes;
type LinkItem = { es: string; en: string; href: string; category?: string };
type Shortcut = LinkItem & { icon: IconName };
const groups = [
  { es: 'Explora Puerto Rico', en: 'Explore Puerto Rico', tone: 'blue', links: [
    { es: 'Mapa', en: 'Map', href: '/mapa', icon: 'map' },
    { es: 'Radar', en: 'Radar', href: '/radar', icon: 'radar' },
    { es: 'Eventos', en: 'Events', href: '/eventos', category: 'eventos', icon: 'ticket' },
    { es: 'Playas', en: 'Beaches', href: '/explorar/playas', category: 'playas', icon: 'beach' },
  ] },
  { es: 'Planifica tu salida', en: 'Plan an outing', tone: 'green', links: [
    { es: 'Pichea Trip', en: 'Pichea Trip', href: '/trip', icon: 'trip' },
    { es: 'Restaurantes', en: 'Restaurants', href: '/explorar/restaurantes', category: 'restaurantes', icon: 'food' },
    { es: 'Alquileres', en: 'Rentals', href: '/explorar/alquileres', category: 'alquileres', icon: 'key' },
    { es: 'Calendario', en: 'Calendar', href: '/perfil/calendario', icon: 'calendar' },
  ] },
  { es: 'Compra y resuelve', en: 'Shop and get help', tone: 'purple', links: [
    { es: 'Marketplace', en: 'Marketplace', href: '/market', icon: 'market' },
    { es: 'Clasificados', en: 'Classifieds', href: '/clasificados', icon: 'classifieds' },
    { es: 'Ofertas', en: 'Deals', href: '/ofertas', category: 'ofertas', icon: 'offers' },
    { es: 'Servicios', en: 'Services', href: '/tareas', icon: 'services' },
  ] },
] satisfies { es: string; en: string; tone: string; links: Shortcut[] }[];

const accents: Partial<Record<IconName, string>> = {
  radar: 'M32 28 50 13l4 8-20 12Zm0-3a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z',
  ticket: 'M40 20h2v5h-2Zm0 9h2v5h-2Zm0 9h2v5h-2ZM23 24l2 5 6 .5-4 3.5 1 6-5-3-5 3 1-6-4-3.5 6-.5Z',
  trip: 'M21 21h3v29h-3Zm19 0h3v29h-3Z',
  calendar: 'M18 32h6v5h-6Zm11 0h6v5h-6Zm11 0h6v5h-6ZM18 41h6v5h-6Zm11 0h6v5h-6Zm11 0h6v5h-6Z',
  market: 'M22 31q10 13 20 0l2 2q-12 17-24 0Z',
  offers: 'M28 41l13-13 2 2-13 13Zm0-14a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm14 9a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
};

function ShortcutIcon({ icon }: { icon: IconName }) {
  const id = 'pichea-shortcut-' + icon;
  return (
    <svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id} x1="0%" y1="0%" x2="95%" y2="100%">
          <stop className="pichea-icon-light" />
          <stop offset=".4" className="pichea-icon-mid" />
          <stop offset="1" className="pichea-icon-dark" />
        </linearGradient>
      </defs>
      {icon === 'map' ? <path className="pichea-icon-base" d="m9 63 20-7 13 4 18-6 11 12-19 8-15-4-17 5Z" /> : <ellipse className="pichea-icon-shadow" cx="41" cy="68" rx="24" ry="4" />}
      <g transform="translate(8 5)">
        <path d={shapes[icon]} transform="translate(5 5)" fillRule="evenodd" className="pichea-icon-depth" />
        <path d={shapes[icon]} fill={'url(#' + id + ')'} fillRule="evenodd" className="pichea-icon-edge" />
        {accents[icon] && <path d={accents[icon]} className="pichea-icon-accent" fillRule="evenodd" />}
      </g>
    </svg>
  );
}

const moreFeatures: (LinkItem & { glyph: string })[] = [
  { href: '/perfil/alertas', es: 'Alertas', en: 'Alerts', glyph: 'bell' },
  { href: '/comunidad', es: 'Comunidad', en: 'Community', glyph: 'users' },
  { href: '/tv', es: 'Pichea TV', en: 'Pichea TV', glyph: 'tv' },
  { href: '/fin-de-semana', es: 'Este fin de semana', en: 'This weekend', glyph: 'sun' },
];

function DirectoryIcon({ name }: { name: string }) {
  return <span className="pichea-directory-icon" aria-hidden="true">{name === 'bell' ? <Icon name="bell" size={15} /> : <CatIcon name={name} size={15} />}</span>;
}

export default function HomeShortcuts({ eventsEnabled }: { eventsEnabled: boolean }) {
  const rows = groups.map(group => ({
    ...group,
    links: group.links.map((link): Shortcut => !eventsEnabled && link.href === '/eventos'
      ? { es: 'Atracciones', en: 'Attractions', href: '/explorar/atracciones', category: 'atracciones', icon: 'adventure' }
      : link),
  }));
  const featuredSlugs = new Set(rows.flatMap(row => row.links.map(link => link.category)));
  const remaining = categories.filter(category => !featuredSlugs.has(category.slug) && (eventsEnabled || category.slug !== 'eventos'));
  return (
    <section className="section pichea-shortcuts" aria-labelledby="pichea-shortcuts-heading">
      <div className="pichea-shortcut-shell">
        <header className="pichea-shortcut-title">
          <p><T es="DESCUBRE LA ISLA" en="DISCOVER THE ISLAND" /></p>
          <h2 id="pichea-shortcuts-heading"><T es="Explora en Pichea" en="Explore on Pichea" /></h2>
        </header>
        {rows.map(row => (
          <div key={row.tone} className={'pichea-shortcut-row pichea-shortcut-' + row.tone}>
            <h3><T es={row.es} en={row.en} /></h3>
            <div className="pichea-shortcut-grid">
              {row.links.map(link => (
                <Link href={link.href} key={link.href} prefetch={false} className={'pichea-tile-' + link.icon}>
                  <ShortcutIcon icon={link.icon} />
                  <span><T es={link.es} en={link.en} /></span>
                </Link>
              ))}
            </div>
          </div>
        ))}
        <details className="pichea-shortcut-more">
          <summary>
            <span><T es="Ver todas las categorías" en="See all categories" /></span>
            <span><T es="Ver menos" en="Show less" /></span>
          </summary>
          <div className="pichea-shortcut-directory">
            {([
              { section: 'principal', es: 'Explorar', en: 'Explore' },
              { section: 'servicios', es: 'Profesionales y servicios', en: 'Professionals and services' },
              { section: 'diario', es: 'Para el día a día', en: 'Everyday essentials' },
            ] as const).map(group => {
              const links = remaining.filter(category => category.section === group.section);
              return links.length > 0 && (
                <section key={group.section}>
                  <h3><T es={group.es} en={group.en} /></h3>
                  <ul>{links.map(category => <li key={category.slug}><Link href={'/explorar/' + category.slug} prefetch={false}><DirectoryIcon name={category.icon} /><span><Tx text={category.label} /></span></Link></li>)}</ul>
                </section>
              );
            })}
            <section>
              <h3><T es="Más de Pichea" en="More from Pichea" /></h3>
              <ul>{moreFeatures.map(link => <li key={link.href}><Link href={link.href} prefetch={false}><DirectoryIcon name={link.glyph} /><span><T es={link.es} en={link.en} /></span></Link></li>)}</ul>
            </section>
          </div>
        </details>
      </div>
    </section>
  );
}
