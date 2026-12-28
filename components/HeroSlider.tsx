'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { commons } from '@/lib/data';
import './pichea.css';

const SLIDES = [
  {
    kicker: 'DESCUBRE',
    title: 'Encuentra todo en la isla',
    cta: 'Explorar',
    href: '/explorar',
    img: commons('The_Colors_of_Old_San_Juan_(28488284470).jpg', 1200),
  },
  {
    kicker: 'PLAYAS',
    title: 'Las mejores playas de Puerto Rico',
    cta: 'Ver playas',
    href: '/explorar/playas',
    img: commons('Flamenco_Beach,_Culebra_Island,_Puerto_Rico.jpg', 1200),
  },
  {
    kicker: 'COMER',
    title: 'Mofongo, lechón y más sabor boricua',
    cta: 'Ver restaurantes',
    href: '/explorar/restaurantes',
    img: commons('Mofongo_puertoriqueño.jpg', 1200),
  },
  {
    kicker: 'AVENTURA',
    title: 'Cuevas, bosques y cascadas',
    cta: 'Ver atracciones',
    href: '/explorar/atracciones',
    img: commons('Cueva_Ventana_y_Río_Grande_de_Arecibo_en_Puerto_Rico.jpg', 1200),
  },
];

export type HeroAd = { id: string; kicker: string; title: string; cta: string; href: string; img: string };

/** Slider grande del inicio. Los anuncios pagados del formato "Slider grande" entran como segunda foto. */
export default function HeroSlider({ ads = [], premium = [] }: { ads?: HeroAd[]; premium?: HeroAd[] }) {
  // Negocios Premium salen después de los anuncios; no cuentan como vistas de anuncio.
  const all = [SLIDES[0], ...ads.map((a) => ({ ...a, ad: true })), ...premium.map((p) => ({ ...p, id: undefined, ad: true })), ...SLIDES.slice(1)] as ((typeof SLIDES)[number] & { id?: string; ad?: boolean })[];
  const [i, setI] = useState(0);
  const [pause, setPause] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const moved = useRef(false);
  const seen = useRef(new Set<string>());
  const n = all.length;

  useEffect(() => {
    const t = setInterval(() => setI((k) => (k + 1) % n), 5000);
    return () => clearInterval(t);
  }, [n, pause]);
  // El anuncio cuenta una vista cuando su foto sale en pantalla.
  useEffect(() => {
    const s = all[i];
    if (!s?.id || seen.current.has(s.id)) return;
    seen.current.add(s.id);
    new Image().src = `/api/ad?v=${s.id}`;
  }, [i, all]);

  // Deslizar con el dedo (o arrastrar con el ratón) para pasar de una foto a otra.
  const go = (d: number) => {
    setI((k) => (k + d + n) % n);
    setPause((p) => p + 1);
  };
  const onDown = (e: React.PointerEvent) => {
    start.current = { x: e.clientX, y: e.clientY };
    moved.current = false;
  };
  const onUp = (e: React.PointerEvent) => {
    const st = start.current;
    start.current = null;
    if (!st) return;
    const dx = e.clientX - st.x;
    const dy = e.clientY - st.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      moved.current = true;
      go(dx < 0 ? 1 : -1);
    }
  };

  return (
    <div
      className="slider"
      aria-roledescription="carrusel"
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerCancel={() => (start.current = null)}
      onClickCapture={(e) => {
        if (moved.current) {
          e.preventDefault();
          e.stopPropagation();
          moved.current = false;
        }
      }}
      onDragStart={(e) => e.preventDefault()}
    >
      {all.map((s, n) => (
        <div key={s.id || s.href} className={`slide${n === i ? ' on' : ''}`} aria-hidden={n !== i}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.img} alt={s.title} className="cover" loading={n === 0 ? 'eager' : 'lazy'} />
          <div className="slide-shade" />
          <div className="slide-text">
            <span className="kicker">{s.ad ? `PATROCINADO · ${s.kicker}` : s.kicker}</span>
            <span className="big">{s.title}</span>
            {s.ad ? (
              <a href={s.href} className="btn" tabIndex={n === i ? 0 : -1}>
                {s.cta}
              </a>
            ) : (
              <Link href={s.href} className="btn" tabIndex={n === i ? 0 : -1}>
                {s.cta}
              </Link>
            )}
          </div>
        </div>
      ))}
      <div className="dots">
        {all.map((s, n) => (
          <button key={s.id || s.href} aria-label={`Ir a ${s.kicker}`} className={n === i ? 'on' : ''} onClick={() => { setI(n); setPause((p) => p + 1); }} />
        ))}
      </div>
    </div>
  );
}
