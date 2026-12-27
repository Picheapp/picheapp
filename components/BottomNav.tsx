'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Tx } from './I18n';
import Icon from './Icon';

const items = [
  { href: '/', label: 'Inicio', icon: 'home' as const },
  { href: '/explorar', label: 'Explorar', icon: 'grid' as const },
  { href: '/publicar', label: 'Publicar', icon: 'plus' as const, fab: true },
  { href: '/market', label: 'Market', icon: 'bag' as const },
  { href: '/perfil', label: 'Perfil', icon: 'user' as const },
];

export default function BottomNav() {
  const path = usePathname() || '/';
  // En /asistente la caja para escribir va abajo, como en los mensajes: la barra la tapaba.
  if (path.startsWith('/negocio/') || path.startsWith('/mensajes/') || path.startsWith('/asistente')) return null;

  return (
    <nav className="bnav" aria-label="Navegación principal">
      {items.map((it) => {
        const on = it.href === '/' ? path === '/' : path.startsWith(it.href);
        return (
          <Link key={it.href} href={it.href} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>
            {it.fab ? (
              <span className="fab">
                <Icon name="plus" size={24} stroke={2.4} />
              </span>
            ) : (
              <Icon name={it.icon} size={24} />
            )}
            <Tx text={it.label}/>
          </Link>
        );
      })}
    </nav>
  );
}
