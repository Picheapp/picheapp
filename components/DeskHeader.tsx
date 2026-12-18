'use client';

import Link from 'next/link';
import ThemeToggle from './ThemeToggle';
import { usePathname } from 'next/navigation';
import { LanguageToggle,Tx,useLocale } from './I18n';
import { translate } from '@/lib/i18n';
import Icon from './Icon';

const links = [
  { href: '/explorar', label: 'Explorar' },
  { href: '/eventos', label: 'Eventos' },
  { href: '/market', label: 'Market' },
  { href: '/clasificados', label: 'Clasificados' },
  { href: '/tareas', label: 'Servicios' },
  { href: '/mapa', label: 'Mapa' },
];

/** Barra de navegación de la versión de computadora. En el teléfono y en modo app no se ve. */
export default function DeskHeader() {
  const {locale}=useLocale();
  const path = usePathname() || '/';

  return (
    <header className="dhead">
      <div className="dhead-in">
        <Link href="/" className="logo" aria-label="Pichea, inicio">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-192.png" alt="" width={38} height={38} style={{ borderRadius: 11, background: '#000', objectFit: 'cover' }} />
          <span className="logo-word">PICHEA</span>
        </Link>

        <nav className="dhead-nav" aria-label="Secciones">
          {links.map((l) => {
            const on = path.startsWith(l.href);
            return (
              <Link key={l.href} href={l.href} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>
                <Tx text={l.label}/>
              </Link>
            );
          })}
        </nav>

        <form className="dhead-search" action="/buscar" role="search">
          <Icon name="search" size={18} />
          <input name="q" placeholder={translate("Buscar…",locale)} aria-label="Buscar" />
        </form>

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
          <Link href="/negocios" className="dhead-ic" aria-label="Para negocios" title="Para negocios" style={{ width: 'auto', padding: '0 12px', fontSize: 13, fontWeight: 700 }}>
            <Tx text="Negocios"/>
          </Link>
          <Link href="/publicar" className="dhead-cta">
            <Icon name="plus" size={18} stroke={2.4} /> <Tx text="Publicar"/>
          </Link>
        </div>
      </div>
    </header>
  );
}
