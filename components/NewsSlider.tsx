'use client';

import Link from 'next/link';
import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import './news.css';

/** Slider de noticias del inicio: una nota a la vez, flechas, puntos y pasa sola cada 6 segundos. */
export default function NewsSlider({ children, title = 'Noticias de Puerto Rico', more = '/noticias' }: { children: ReactNode; title?: string; more?: string | null }) {
  const slides = Children.toArray(children);
  const track = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  const go = useCallback((i: number) => {
    const el = track.current;
    if (!el || !slides.length) return;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    // Si ya se ve la última noticia y va hacia adelante, vuelve al principio.
    const n = i > idx && atEnd ? 0 : (i + slides.length) % slides.length;
    const slide = el.children[n] as HTMLElement | undefined;
    if (slide) el.scrollTo({ left: slide.offsetLeft - el.offsetLeft, behavior: 'smooth' });
    setIdx(n);
  }, [slides.length, idx]);

  // Pasa sola, salvo que la persona la esté tocando o tenga el mouse encima.
  useEffect(() => {
    if (paused || slides.length < 2) return;
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const t = window.setInterval(() => go(idx + 1), 6000);
    return () => window.clearInterval(t);
  }, [idx, paused, go, slides.length]);

  // Si la persona desliza con el dedo, los puntos siguen la nota que se ve.
  const onScroll = () => {
    const el = track.current;
    if (!el) return;
    const kids = Array.from(el.children) as HTMLElement[];
    let best = 0;
    let dist = Infinity;
    kids.forEach((k, i) => {
      const d = Math.abs(k.offsetLeft - el.offsetLeft - el.scrollLeft);
      if (d < dist) { dist = d; best = i; }
    });
    if (best !== idx) setIdx(best);
  };

  if (!slides.length) return null;

  return (
    <div
      className="nws-wrap"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => window.setTimeout(() => setPaused(false), 4000)}
    >
      <div className="section-title">
        <h2><span className="nws-badge">📰</span> {title}</h2>
        <div className="row gap-8">
          {slides.length > 1 && (
            <>
              <button type="button" className="nws-arrow" onClick={() => go(idx - 1)} aria-label="Noticia anterior">‹</button>
              <button type="button" className="nws-arrow" onClick={() => go(idx + 1)} aria-label="Próxima noticia">›</button>
            </>
          )}
          {more && <Link href={more}>Ver todas</Link>}
        </div>
      </div>
      <div className="nws-track" ref={track} onScroll={onScroll} aria-roledescription="carrusel" aria-label={title}>
        {slides.map((s, i) => (
          <div className="nws-slide" key={i} aria-roledescription="noticia" aria-label={`${i + 1} de ${slides.length}`}>
            {s}
          </div>
        ))}
      </div>
      {slides.length > 1 && (
        <div className="nws-dots" role="tablist" aria-label="Escoge una noticia">
          {slides.map((_, i) => (
            <button key={i} type="button" role="tab" aria-selected={i === idx} aria-label={`Noticia ${i + 1}`} className={i === idx ? 'on' : ''} onClick={() => go(i)} />
          ))}
        </div>
      )}
    </div>
  );
}
