'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import ThemeToggle from './ThemeToggle';
import { usePathname } from 'next/navigation';
import Icon from './Icon';

const primaryLinks = [
  { href: '/explorar', label: 'Explorar' },
  { href: '/mapa', label: 'Mapa' },
  { href: '/eventos', label: 'Eventos' },
  { href: '/tareas', label: 'Servicios' },
];
const moreLinks = [
  { href: '/market', label: 'Market', detail: 'Productos y negocios' },
  { href: '/clasificados', label: 'Clasificados', detail: 'Compra, vende y alquila' },
];

/** Navegación de computadora. En el teléfono y en modo app se usa el menú móvil. */
export default function DeskHeader() {
  const path = usePathname() || '/';
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const moreActive = moreLinks.some((item) => path.startsWith(item.href));

  useEffect(() => {
    setMoreOpen(false);
  }, [path]);

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !moreRef.current?.contains(event.target)) setMoreOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  return (
    <header className="dhead">
      <div className="dhead-in">
        <Link href="/" className="logo" aria-label="Pichea, inicio">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-192.png" alt="" width={38} height={38} style={{ borderRadius: 11, background: '#000', objectFit: 'cover' }} />
          <span className="logo-word">PICHEA</span>
        </Link>

        <nav className="dhead-nav" aria-label="Secciones principales">
          {primaryLinks.map((item) => {
            const on = path.startsWith(item.href);
            return (
              <Link key={item.href} href={item.href} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>
                {item.label}
              </Link>
            );
          })}
          <div className="dhead-more" ref={moreRef}>
            <button
              type="button"
              className={moreActive || moreOpen ? 'dhead-more-trigger on' : 'dhead-more-trigger'}
              aria-expanded={moreOpen}
              aria-controls="dhead-more-panel"
              onClick={() => setMoreOpen((open) => !open)}
            >
              Más <span aria-hidden="true">⌄</span>
            </button>
            {moreOpen && (
              <div className="dhead-more-panel" id="dhead-more-panel">
                <strong>Más de Pichea</strong>
                {moreLinks.map((item) => {
                  const on = path.startsWith(item.href);
                  return (
                    <Link key={item.href} href={item.href} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined} onClick={() => setMoreOpen(false)}>
                      <b>{item.label}</b>
                      <small>{item.detail}</small>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        <form className="dhead-search" action="/buscar" role="search">
          <Icon name="search" size={18} />
          <input name="q" placeholder="Buscar negocios…" aria-label="Buscar negocios" />
        </form>

        <div className="dhead-actions">
          <ThemeToggle className="dhead-ic" />
          <Link href="/mensajes" className="dhead-ic" aria-label="Mensajes" title="Mensajes">
            <Icon name="chat" size={20} />
          </Link>
          <Link href="/perfil?tab=notificaciones" className="dhead-ic" aria-label="Notificaciones" title="Notificaciones">
            <Icon name="bell" size={20} />
          </Link>
          <Link href="/perfil" className="dhead-ic" aria-label="Mi perfil" title="Mi perfil">
            <Icon name="user" size={20} />
          </Link>
          <Link href="/negocios" className={path.startsWith('/negocios') ? 'dhead-business-link on' : 'dhead-business-link'} aria-current={path.startsWith('/negocios') ? 'page' : undefined}>
            Para negocios
          </Link>
          <Link href="/publicar" className="dhead-cta">
            <Icon name="plus" size={18} stroke={2.4} /> Publicar
          </Link>
        </div>
      </div>
    </header>
  );
}
