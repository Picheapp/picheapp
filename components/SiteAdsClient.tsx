'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { onlyOwn } from '@/lib/banner-promo';
import { noAdsHere as blocked } from './PageBanner';

const noAdsHere = (path: string) => blocked(path) || onlyOwn(path);

export type SlotAd = { id: string; headline: string; sub: string | null; name: string; img: string | null; href: string; cta: string };

const BTN: Record<string, string> = { visit: 'Ver más', whatsapp: 'WhatsApp', lead: 'Pedir info' };
const view = (id: string) => {
  new Image().src = `/api/ad?v=${id}`;
};

/** Banner flaquito arriba de cada página. Se puede cerrar y no vuelve en esa visita. */
export function AdBar({ ad }: { ad: SlotAd | null }) {
  const path = usePathname() || '/';
  const [closed, setClosed] = useState(true);
  useEffect(() => {
    setClosed(sessionStorage.getItem('pichea-adbar') === ad?.id);
  }, [ad?.id]);
  const show = ad && !closed && !noAdsHere(path);
  useEffect(() => {
    if (show) view(ad!.id);
  }, [show, ad, path]);
  if (!show) return null;
  return (
    <div className="ad-bar no-print" role="region" aria-label="Anuncio">
      <span className="ad-bar-k">Patrocinado</span>
      <span>{ad.headline}</span>
      <a className="ad-bar-btn" href={ad.href}>
        {BTN[ad.cta] || 'Ver más'}
      </a>
      <button
        type="button"
        className="ad-bar-x"
        aria-label="Cerrar anuncio"
        onClick={() => {
          sessionStorage.setItem('pichea-adbar', ad.id);
          setClosed(true);
        }}
      >
        ✕
      </button>
    </div>
  );
}

/** Anuncio de página completa: sale una vez al día, a los pocos segundos de la segunda página que abre la persona. */
export function AdFull({ ad }: { ad: SlotAd | null }) {
  const path = usePathname() || '/';
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!ad || noAdsHere(path)) return;
    const today = new Date().toISOString().slice(0, 10);
    if (localStorage.getItem('pichea-adfull') === today) return;
    const pages = Number(sessionStorage.getItem('pichea-pages') || '0') + 1;
    sessionStorage.setItem('pichea-pages', String(pages));
    if (pages < 2) return;
    const t = setTimeout(() => {
      localStorage.setItem('pichea-adfull', today);
      setOpen(true);
      view(ad.id);
    }, 2500);
    return () => clearTimeout(t);
  }, [ad, path]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open]);
  if (!open || !ad) return null;
  return (
    <div className="ad-full" role="dialog" aria-modal="true" aria-label="Anuncio" onClick={() => setOpen(false)}>
      <div className="ad-full-card" style={ad.img ? { backgroundImage: `url(${ad.img})` } : { background: 'linear-gradient(135deg,#F52235,#7a0a12)' }} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="ad-full-x" aria-label="Cerrar anuncio" onClick={() => setOpen(false)}>
          ✕
        </button>
        <span className="k">Patrocinado · {ad.name}</span>
        <span className="t">{ad.headline}</span>
        {ad.sub && <span className="s">{ad.sub}</span>}
        <a className="go" href={ad.href}>
          {BTN[ad.cta] || 'Ver más'}
        </a>
      </div>
    </div>
  );
}
