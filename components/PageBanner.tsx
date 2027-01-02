'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { onlyOwn, promoFor } from '@/lib/banner-promo';
import { commons } from '@/lib/data';

export type BannerAd = { id: string; headline: string; name: string; img: string | null; href: string; sub?: string | null; cta?: string };

const SAN_JUAN = commons('The_Colors_of_Old_San_Juan_(28488284470).jpg', 1400);

/** Secciones donde no va banner: el inicio ya tiene su carrusel, y las páginas de trabajo, pago o impresión no lo necesitan. */
export const SIN_BANNER = ['admin', 'sistema', 'panel', 'entrar', 'auth', 'factura', 'boleto', 'pedido', 'reserva', 'pago', 'mensajes', 'asistente', 'privacidad', 'creditos', 'connect', 'cupon', 'mi-oferta', 'anuncio'];

/** True en páginas de trabajo, pago o impresión, donde no van anuncios. */
export const noAdsHere = (path: string) => {
  const seg = path.split('/')[1] || '';
  return SIN_BANNER.includes(seg) || (seg === 'comunidad' || seg === 'recompensas') || path.startsWith('/perfil/') || (seg === 'vender' && path !== '/vender') || path.endsWith('/nueva') || path.endsWith('/nuevo');
};

const NONE: BannerAd[] = [];
/** Banner arriba de cada página: anuncios pagados (Ads Manager) que rotan con un mensaje de Pichea para esa sección. */
export default function PageBanner({ ads: all = [] }: { ads?: BannerAd[] }) {
  const path = usePathname() || '/';
  const own = onlyOwn(path), ads = own ? NONE : all;
  const [i, setI] = useState(0);
  const promo = promoFor(path);
  // No mostrar la promoción propia de publicar negocio encima de los iconos de Explorar.
  // Los espacios de los anunciantes de pago siguen disponibles.
  const showPromo = path !== '/explorar';
  const total = ads.length + Number(showPromo);
  // Cuenta una vista solo cuando el anuncio se muestra de verdad (se cobra por vistas).
  const seen = useRef(new Set<string>());

  useEffect(() => {
    setI(0);
    seen.current.clear();
  }, [path]);
  const hidden = path === '/' || noAdsHere(path);
  useEffect(() => {
    const a = ads[i];
    if (hidden || !a || seen.current.has(a.id)) return;
    seen.current.add(a.id);
    new Image().src = `/api/ad?v=${a.id}`;
  }, [i, ads, hidden]);
  useEffect(() => {
    if (total < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % total), 6000);
    return () => clearInterval(t);
  }, [total]);

  if (hidden || total === 0) return null;

  return (
    <div className="page-banner no-print" role="region" aria-label="Destacado">
      {ads.map((a, n) => (
        <a key={a.id} href={a.href} className={`pb-slide${i === n ? ' on' : ''}`} aria-hidden={i !== n} tabIndex={i === n ? 0 : -1}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={a.img || SAN_JUAN} alt="" loading="lazy" />
          <span className="pb-text">
            <span className="pb-kicker ad">Patrocinado · {a.name}</span>
            <span className="pb-title">{a.headline}</span>
          </span>
          <span className="pb-btn">{a.cta === 'whatsapp' ? 'WhatsApp' : a.cta === 'lead' ? 'Pedir info' : 'Ver más'}</span>
        </a>
      ))}
      {showPromo && <Link href={promo.href} className={`pb-slide${i === ads.length ? ' on' : ''}`} aria-hidden={i !== ads.length} tabIndex={i === ads.length ? 0 : -1}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {promo.img && <img src={promo.img} alt="" loading="lazy" />}
        <span className="pb-text">
          <span className="pb-kicker">{promo.kicker}</span>
          <span className="pb-title">{promo.title}</span>
          <span className="pb-sub">{promo.sub}</span>
        </span>
        <span className="pb-btn">{promo.cta}</span>
      </Link>}
      {total > 1 && (
        <div className="pb-dots" aria-hidden="true">
          {Array.from({ length: total }, (_, n) => (
            <i key={n} className={n === i ? 'on' : ''} />
          ))}
        </div>
      )}
      {!own && <Link href="/panel/anuncios" className="pb-own">
        Anúnciate aquí
      </Link>}
    </div>
  );
}
