import { NextStep } from '@/components/NextStep';
import Link from 'next/link';
import Icon from '@/components/Icon';
import CatIcon from '@/components/CatIcon';
import { Sec } from '@/components/Dash';
import { CLASSIFIED_CATS } from '@/lib/market';

import { pageMeta } from '@/lib/seo';
export const metadata = pageMeta({ title: 'Market — Pichea', description: 'Clasificados, servicios, eventos y más en Puerto Rico.', path: '/market' });

const HUB = [
  { href: '/clasificados', title: 'Clasificados', text: 'Autos, casas, artículos y empleos', ic: 'cart', bg: '#E0F4FA', fg: '#0F6E8C' },
  { href: '/tareas', title: 'Servicios', text: 'Pide cotizaciones a profesionales', ic: 'wrench', bg: '#E4F2E7', fg: '#1E6B3E' },
  { href: '/eventos', title: 'Eventos', text: 'Boletos con código QR', ic: 'ticket', bg: '#F1E8FD', fg: '#6B21A8' },
  { href: '/mapa', title: 'Mapa', text: 'Negocios cerca de ti', ic: 'pin', bg: '#FFF4D6', fg: '#8A5A00' },
  { href: '/tv', title: 'Pichea TV', text: 'Videos de negocios y lugares', ic: 'tv', bg: '#FDE8D8', fg: '#9A3412' },
  { href: '/planes', title: 'Para negocios', text: 'Destaca tu negocio', ic: 'briefcase', bg: '#E3EEF8', fg: '#2b2b2b' },
];

export default function Market() {
  return (
    <>
      <header className="hero">
        <div className="row between">
          <h1 style={{ fontSize: 24 }}>Market</h1>
          <Link href="/vender/nuevo" className="icon-btn" aria-label="Vender algo">
            <Icon name="plus" size={20} stroke={2.4} />
          </Link>
        </div>
        <form className="search" action="/clasificados" role="search">
          <Icon name="search" size={20} />
          <input name="q" placeholder="Compra y vende en Puerto Rico" aria-label="Buscar en clasificados" />
          <button type="submit" aria-label="Buscar">
            <Icon name="search" size={18} />
          </button>
        </form>
      </header>

      <Sec>
        <div className="hub">
          {HUB.map((h) => (
            <Link key={h.href} href={h.href}>
              <i style={{ background: h.bg, color: h.fg }}>
                <CatIcon name={h.ic} size={22} />
              </i>
              <b>{h.title}</b>
              <span>{h.text}</span>
            </Link>
          ))}
        </div>
      </Sec>

      <Sec title="Clasificados" right={<Link href="/clasificados">Ver todo</Link>}>
        <div className="grid4">
          {CLASSIFIED_CATS.slice(0, 8).map((s) => (
            <Link key={s.slug} href={`/clasificados?cat=${s.slug}`} className="cat-chip">
              <span className="cat-icon" style={{ background: s.bg, color: s.fg }}>
                <CatIcon name={s.ic} size={26} />
              </span>
              <span className="cat-label">{s.label}</span>
            </Link>
          ))}
        </div>
      </Sec>

      <Sec last>
        <div className="panel">
          <NextStep title="Prepara tu anuncio" hint="Sube fotos propias con buena luz. Incluye el precio, el pueblo y la condición del artículo." actions={[["Mis mensajes","/mensajes"]]} />
          <h3>Compra y vende con cuidado</h3>
          <p>Cada anuncio se revisa antes de publicarse. Chatea dentro de la app y conoce en lugares públicos.</p>
          <Link href="/vender/nuevo" className="cta" style={{ height: 48, fontSize: 15 }}>
            Publicar un anuncio
          </Link>
        </div>
      </Sec>
    </>
  );
}
