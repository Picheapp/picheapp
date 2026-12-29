'use client';

import Link from 'next/link';
import { Children, useEffect, useRef, useState, type ReactNode } from 'react';
import './news.css';

function Chevron({ back = false }: { back?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={back ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  );
}

/** Una portada completa por vez. Al navegar manualmente se detiene la rotación. */
export default function NewsSlider({ children, title = 'Noticias de Puerto Rico', more = '/noticias' }: { children: ReactNode; title?: string; more?: string | null }) {
  const slides = Children.toArray(children);
  const count = slides.length;
  const track = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(0);
  const idx = Math.min(position, Math.max(0, count - 1));
  const [playing, setPlaying] = useState(false);
  const [hover, setHover] = useState(false);

  useEffect(() => {
    if (position !== idx) setPosition(idx);
  }, [position, idx]);

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPlaying(!motion.matches);
    sync();
    motion.addEventListener('change', sync);
    return () => motion.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!playing || hover || count < 2) return;
    const timer = window.setTimeout(() => {
      const el = track.current;
      if (el) {
        const next = (idx + 1) % count;
        el.scrollTo({ left: next * el.clientWidth, behavior: next === 0 ? 'instant' : 'auto' });
      }
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [playing, hover, idx, count]);

  function choose(i: number) {
    setPlaying(false);
    const el = track.current;
    if (el) {
      const next = (i + count) % count;
      el.scrollTo({ left: next * el.clientWidth, behavior: Math.abs(idx - next) > 1 ? 'instant' : 'auto' });
    }
  }

  if (!count) return null;

  return (
    <div className="nws-wrap" role="region" aria-roledescription="carrusel" aria-label={title}>
      <div className="nws-heading">
        <h2>{title}</h2>
        {more && <Link href={more}>Ver todas <Chevron /></Link>}
      </div>
      <div
        className="nws-track"
        ref={track}
        onScroll={({ currentTarget: el }) => {
          if (el.clientWidth) setPosition(Math.max(0, Math.min(count - 1, Math.round(el.scrollLeft / el.clientWidth))));
        }}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onPointerDown={() => setPlaying(false)}
        onFocus={() => setPlaying(false)}
        aria-live={playing ? 'off' : 'polite'}
      >
        {slides.map((slide, i) => (
          <div className="nws-slide" key={i} role="group" aria-roledescription="noticia" aria-label={`${i + 1} de ${count}`} inert={i !== idx}>
            {slide}
          </div>
        ))}
      </div>
      {count > 1 && (
        <div className="nws-controls">
          <div className="nws-steps" role="group" aria-label="Escoge una noticia">
            {slides.map((_, i) => (
              <button key={i} type="button" aria-current={i === idx ? 'true' : undefined} aria-label={`Noticia ${i + 1}`} onClick={() => choose(i)} />
            ))}
          </div>
          <button type="button" aria-label={playing ? 'Pausar noticias' : 'Reproducir noticias'} onClick={() => setPlaying(!playing)}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path d={playing ? 'M3 2h3.5v12H3zM9.5 2H13v12H9.5z' : 'M4 1l11 7-11 7z'} />
            </svg>
          </button>
          <button type="button" className="nws-arrow" onClick={() => choose(idx - 1)} aria-label="Noticia anterior"><Chevron back /></button>
          <button type="button" className="nws-arrow" onClick={() => choose(idx + 1)} aria-label="Próxima noticia"><Chevron /></button>
        </div>
      )}
    </div>
  );
}
