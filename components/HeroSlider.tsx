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

export default function HeroSlider() {
  const [i, setI] = useState(0);
  const [pause, setPause] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const moved = useRef(false);
  const n = SLIDES.length;

  useEffect(() => {
    const t = setInterval(() => setI((k) => (k + 1) % n), 5000);
    return () => clearInterval(t);
  }, [n, pause]);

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
      {SLIDES.map((s, n) => (
        <div key={s.href} className={`slide${n === i ? ' on' : ''}`} aria-hidden={n !== i}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.img} alt="" className="cover" loading={n === 0 ? 'eager' : 'lazy'} />
          <div className="slide-shade" />
          <div className="slide-text">
            <span className="kicker">{s.kicker}</span>
            <span className="big">{s.title}</span>
            <Link href={s.href} className="btn" tabIndex={n === i ? 0 : -1}>
              {s.cta}
            </Link>
          </div>
        </div>
      ))}
      <div className="dots">
        {SLIDES.map((s, n) => (
          <button key={s.href} aria-label={`Ir a ${s.kicker}`} className={n === i ? 'on' : ''} onClick={() => { setI(n); setPause((p) => p + 1); }} />
        ))}
      </div>
    </div>
  );
}
