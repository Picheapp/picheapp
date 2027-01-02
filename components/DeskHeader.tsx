'use client';

import Link from 'next/link';
import { Fragment, useEffect, useRef, useState } from 'react';
import ThemeToggle from './ThemeToggle';
import { usePathname } from 'next/navigation';
import { LanguageToggle, T, Tx, useLocale } from './I18n';
import Icon from './Icon';
import HomeSubnav from './HomeSubnav';
import { exploreGroups } from '@/lib/explore-groups';

const sections = [
  { id: 'discover', es: 'Explorar', en: 'Explore', links: [
    { href: '/explorar', es: 'Ver todas las categorías', en: 'See all categories' },
    { href: '/radar', es: 'Pichea Radar', en: 'Pichea Radar' },
    { href: '/trip', es: 'Pichea Trip', en: 'Pichea Trip' },
  ] },
  { id: 'marketplace', es: 'Marketplace', en: 'Marketplace', links: [
    { href: '/market', es: 'Ver marketplace', en: 'Browse marketplace' },
    { href: '/clasificados', es: 'Clasificados', en: 'Classifieds' },
    { href: '/tareas', es: 'Servicios', en: 'Services' },
  ] },
] as const;

type Section = typeof sections[number]['id'];
const matchesSection = (path: string, href: string) => path === href || path.startsWith(href + '/');

/** Barra de navegación de la versión de computadora. En el teléfono y en modo app no se ve. */
export default function DeskHeader() {
  const {locale}=useLocale();
  const path = usePathname() || '/';
  const mapHref = '/mapa';
  const mapIsCurrent = matchesSection(path, mapHref);
  const eventsCurrent = matchesSection(path, '/eventos') || matchesSection(path, '/cartelera');
  const [selection, setSelection] = useState<{ id: Section; path: string } | null>(null);
  const open = selection?.path === path ? selection.id : null;
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !navRef.current?.contains(event.target)) {
        setSelection(null);
      }
    }
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [open]);

  return (
    <>
    <header className="dhead">
      <div className="dhead-in">
        <Link href="/" className="logo" aria-label="Pichea, inicio">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-192.png" alt="" width={38} height={38} style={{ borderRadius: 11, background: '#000', objectFit: 'cover' }} />
          <span className="logo-word">PICHEA</span>
        </Link>

        <nav
          className="dhead-nav dhead-nav-grouped"
          aria-label={locale === 'en' ? 'Sections' : 'Secciones'}
          ref={navRef}
          onBlur={(event) => {
            if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) {
              setSelection(null);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && open) {
              event.preventDefault();
              event.currentTarget.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus();
              setSelection(null);
            }
          }}
        >
          {sections.map((section) => {
            const active = section.links.some((link) => matchesSection(path, link.href));
            const isOpen = open === section.id;
            const panel = 'dhead-panel-' + section.id;
            return (
              <Fragment key={section.id}>
              <div className={'dhead-section' + (section.id === 'discover' ? ' dhead-has-mega' : '')}>
                <button
                  type="button"
                  className={'dhead-section-toggle' + (active ? ' on' : '')}
                  aria-expanded={isOpen}
                  aria-controls={panel}
                  onClick={() => setSelection(isOpen ? null : { id: section.id, path })}
                >
                  <T es={section.es} en={section.en} />
                  <span aria-hidden="true"><Icon name="chevron" size={15} /></span>
                </button>
                <div id={panel} className={'dhead-section-panel' + (section.id === 'discover' ? ' dhead-mega' : '')} hidden={!isOpen}>
                {section.id === 'discover' && <div className="dhead-mega-grid">{exploreGroups.map((group) => (
                  <section key={group.es}>
                    <h3><T es={group.es} en={group.en} /></h3>
                    <ul>{group.links.map(([slug, label]) => (
                      <li key={slug}><Link href={'/explorar/' + slug} prefetch={false} onClick={() => setSelection(null)}><Tx text={label} /></Link></li>
                    ))}</ul>
                  </section>
                ))}</div>}
                <ul className={section.id === 'discover' ? 'dhead-mega-foot' : undefined}>
                  {section.links.map((link) => {
                    const current = matchesSection(path, link.href);
                    return (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          className={current ? 'on' : undefined}
                          aria-current={current ? 'page' : undefined}
                          onClick={() => setSelection(null)}
                        >
                          <T es={link.es} en={link.en} />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                </div>
              </div>
              {section.id === 'discover' && <Link href="/eventos"
                className={'dhead-direct' + (eventsCurrent ? ' on' : '')}
                aria-current={eventsCurrent ? 'page' : undefined}
                onClick={() => setSelection(null)}
              >
                <T es="Eventos" en="Events" />
              </Link>}
              {section.id === 'marketplace' && <Link href={mapHref}
                className={'dhead-direct' + (mapIsCurrent ? ' on' : '')}
                aria-current={mapIsCurrent ? 'page' : undefined}
                onClick={() => setSelection(null)}
              >
                <T es="Mapa" en="Map" />
              </Link>}
              </Fragment>
            );
          })}
        </nav>

        <div className="dhead-actions">
          <LanguageToggle/><ThemeToggle className="dhead-ic" />
          <Link href="/mensajes" className="dhead-ic dhead-message" aria-label="Mensajes" title="Mensajes">
            <Icon name="chat" size={20} />
          </Link>
          <Link href="/perfil?tab=notificaciones" className="dhead-ic dhead-notice" aria-label="Notificaciones" title="Notificaciones">
            <Icon name="bell" size={20} />
          </Link>
          <Link href="/perfil" className="dhead-ic" aria-label="Mi perfil" title="Mi perfil">
            <Icon name="user" size={20} />
          </Link>
          {path !== '/' && <Link href="/negocios" className="dhead-ic" aria-label="Para negocios" title="Para negocios" style={{ width: 'auto', padding: '0 12px', fontSize: 13, fontWeight: 700 }}>
            <Tx text="Negocios"/>
          </Link>}
          <Link href="/publicar" className="dhead-cta">
            <Icon name="plus" size={18} stroke={2.4} /> <Tx text="Publicar"/>
          </Link>
        </div>
      </div>
    </header>
    {path === '/' && <HomeSubnav />}
    </>
  );
}
