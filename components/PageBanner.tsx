'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { commons } from '@/lib/data';

export type BannerAd = { id: string; headline: string; name: string; img: string | null };

type Promo = { kicker: string; title: string; sub: string; cta: string; href: string; img: string };

const IMG = {
  sanjuan: commons('The_Colors_of_Old_San_Juan_(28488284470).jpg', 1400),
  playa: commons('Flamenco_Beach,_Culebra_Island,_Puerto_Rico.jpg', 1400),
  mofongo: commons('Mofongo_puertoriqueño.jpg', 1400),
  cueva: commons('Cueva_Ventana_y_Río_Grande_de_Arecibo_en_Puerto_Rico.jpg', 1400),
};

/** Mensaje de Pichea según la sección donde está la persona. */
function promoFor(path: string): Promo {
  const s = path.split('/')[1] || '';
  switch (s) {
    case 'market':
    case 'vender':
    case 'clasificados':
      return { kicker: 'Market', title: 'Vende lo que ya no usas', sub: 'Publica gratis y chatea dentro de Pichea.', cta: 'Publicar anuncio', href: '/vender/nuevo', img: IMG.sanjuan };
    case 'tareas':
      return { kicker: 'Servicios', title: 'Pide cotizaciones gratis', sub: 'Profesionales de la isla te contestan rápido.', cta: 'Pedir un servicio', href: '/tareas/nueva', img: IMG.cueva };
    case 'eventos':
    case 'tv':
      return { kicker: 'Eventos', title: '¿Tienes un evento? Vende tus boletos aquí', sub: 'Boletos con código QR y check-in en la puerta.', cta: 'Crear evento', href: '/panel/evento', img: IMG.sanjuan };
    case 'negocios':
    case 'planes':
    case 'publicar':
    case 'reclamar':
      return { kicker: 'Para negocios', title: 'Destaca tu negocio en Pichea', sub: 'Sal primero en el inicio y en la búsqueda.', cta: 'Ver planes', href: '/planes', img: IMG.mofongo };
    case 'mapa':
    case 'pueblo':
      return { kicker: 'Descubre', title: 'Las mejores playas de Puerto Rico', sub: 'Encuentra qué hacer cerca de ti.', cta: 'Ver playas', href: '/explorar/playas', img: IMG.playa };
    case 'perfil':
      return { kicker: 'Pichea', title: '¿Tienes un negocio? Publícalo gratis', sub: 'Tu página, tus ventas y tus clientes en un solo panel.', cta: 'Publicar negocio', href: '/publicar', img: IMG.mofongo };
    default:
      return { kicker: 'Descubre', title: 'Mofongo, lechón y más sabor boricua', sub: 'Restaurantes y lugares verificados en toda la isla.', cta: 'Ver restaurantes', href: '/explorar/restaurantes', img: IMG.mofongo };
  }
}

/** Secciones donde no va banner: el inicio ya tiene su carrusel, y las páginas de trabajo, pago o impresión no lo necesitan. */
const SIN_BANNER = ['admin', 'sistema', 'panel', 'entrar', 'auth', 'factura', 'boleto', 'pedido', 'reserva', 'pago', 'mensajes', 'asistente', 'privacidad', 'creditos', 'cupon', 'mi-oferta'];

/** Banner arriba de cada página: anuncios pagados (Ads Manager) que rotan con un mensaje de Pichea para esa sección. */
export default function PageBanner({ ads = [] }: { ads?: BannerAd[] }) {
  const path = usePathname() || '/';
  const seg = path.split('/')[1] || '';
  const [i, setI] = useState(0);
  const promo = promoFor(path);
  const total = ads.length + 1;

  useEffect(() => {
    setI(0);
  }, [path]);
  useEffect(() => {
    if (total < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % total), 6000);
    return () => clearInterval(t);
  }, [total]);

  if (path === '/' || SIN_BANNER.includes(seg) || (seg === 'vender' && path !== '/vender') || path.endsWith('/nueva') || path.endsWith('/nuevo')) return null;

  return (
    <div className="page-banner no-print" role="region" aria-label="Destacado">
      {ads.map((a, n) => (
        <a key={a.id} href={`/api/ad?c=${a.id}`} className={`pb-slide${i === n ? ' on' : ''}`} aria-hidden={i !== n} tabIndex={i === n ? 0 : -1}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={a.img || IMG.sanjuan} alt="" loading="lazy" />
          <span className="pb-text">
            <span className="pb-kicker ad">Patrocinado · {a.name}</span>
            <span className="pb-title">{a.headline}</span>
          </span>
          <span className="pb-btn">Ver más</span>
        </a>
      ))}
      <Link href={promo.href} className={`pb-slide${i === ads.length ? ' on' : ''}`} aria-hidden={i !== ads.length} tabIndex={i === ads.length ? 0 : -1}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={promo.img} alt="" loading="lazy" />
        <span className="pb-text">
          <span className="pb-kicker">{promo.kicker}</span>
          <span className="pb-title">{promo.title}</span>
          <span className="pb-sub">{promo.sub}</span>
        </span>
        <span className="pb-btn">{promo.cta}</span>
      </Link>
      {total > 1 && (
        <div className="pb-dots" aria-hidden="true">
          {Array.from({ length: total }, (_, n) => (
            <i key={n} className={n === i ? 'on' : ''} />
          ))}
        </div>
      )}
      {ads.map((a) => (
        // Cuenta una impresión por anuncio al cargar la página (igual que los banners del inicio).
        // eslint-disable-next-line @next/next/no-img-element
        <img key={`v${a.id}`} src={`/api/ad?v=${a.id}`} alt="" width={1} height={1} style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} />
      ))}
      <Link href="/panel/anuncios" className="pb-own">
        Anúnciate aquí
      </Link>
    </div>
  );
}
