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
export default function HeroSlider({ ads = [] }: { ads?: HeroAd[] }) {
  const all = [SLIDES[0], ...ads.map((a) => ({ ...a, ad: true })), ...SLIDES.slice(1)] as ((typeof SLIDES)[number] & { id?: string; ad?: boolean })[];
  const [i, setI] = useState(0);
  const seen = useRef(new Set<string>());

  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % all.length), 5000);
    return () => clearInterval(t);
  }, [all.length]);
  // El anuncio cuenta una vista cuando su foto sale en pantalla.
  useEffect(() => {
    const s = all[i];
    if (!s?.id || seen.current.has(s.id)) return;
    seen.current.add(s.id);
    new Image().src = `/api/ad?v=${s.id}`;
  }, [i, all]);

  return (
    <div className="slider" aria-roledescription="carrusel">
      {all.map((s, n) => (
        <div key={s.id || s.href} className={`slide${n === i ? ' on' : ''}`} aria-hidden={n !== i}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.img} alt="" className="cover" loading={n === 0 ? 'eager' : 'lazy'} />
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
          <button key={s.id || s.href} aria-label={`Ir a ${s.kicker}`} className={n === i ? 'on' : ''} onClick={() => setI(n)} />
        ))}
      </div>
    </div>
  );
}
