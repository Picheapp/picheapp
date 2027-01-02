'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { T } from './I18n';

export type HeroSlide = { key: string; img: string; es: string; en?: string; ctaEs: string; ctaEn?: string; href: string; sponsor?: string; adId?: string; focus?: string };

/** Banner panorámico del inicio. El buscador queda fijo y las fotos rotan detrás; los anuncios pagados y Premium conservan su turno. */
export default function HomeHero({ slides, children }: { slides: HeroSlide[]; children: ReactNode }) {
  const n = slides.length;
  const [i, setI] = useState(0);
  const [restart, setRestart] = useState(0);
  const [loaded, setLoaded] = useState<number[]>([0]);
  const start = useRef<{ x: number; y: number } | null>(null);
  const seen = useRef(new Set<string>());

  useEffect(() => {
    if (n < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setInterval(() => setI((k) => (k + 1) % n), 6500);
    return () => window.clearInterval(t);
  }, [n, restart]);
  // Solo baja la foto que se ve y la que sigue.
  useEffect(() => {
    const t = window.setTimeout(() => setLoaded((l) => [...new Set([...l, i, (i + 1) % n])]), i === 0 ? 1500 : 0);
    return () => window.clearTimeout(t);
  }, [i, n]);
  // El anuncio cuenta una vista cuando su foto sale en pantalla.
  useEffect(() => {
    const id = slides[i]?.adId;
    if (!id || seen.current.has(id)) return;
    seen.current.add(id);
    new Image().src = `/api/ad?v=${id}`;
  }, [i, slides]);

  const go = (k: number) => { setI((k + n) % n); setRestart((r) => r + 1); };
  const cur = slides[i];
  const caption = (
    <>
      {cur.sponsor && <small><T es="Patrocinado" en="Sponsored" />: {cur.sponsor}</small>}
      <b><T es={cur.es} en={cur.en || cur.es} /></b>
      <span><T es={cur.ctaEs} en={cur.ctaEn || cur.ctaEs} /></span>
    </>
  );
  return (
    <header
      className="hp-hero"
      onPointerDown={(e) => { start.current = (e.target as HTMLElement).closest('a,button,input,select,form') ? null : { x: e.clientX, y: e.clientY }; }}
      onPointerUp={(e) => {
        const s = start.current; start.current = null;
        if (!s) return;
        const dx = e.clientX - s.x;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - s.y)) go(i + (dx < 0 ? 1 : -1));
      }}
      onPointerCancel={() => { start.current = null; }}
    >
      <div className="hp-hero-photos" aria-hidden="true">
        {slides.map((s, k) => (loaded.includes(k) || k === i) && (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={s.key} src={s.img} alt="" draggable={false} className={k === i ? 'on' : ''} fetchPriority={k === 0 ? 'high' : 'auto'} style={s.focus ? { objectPosition: s.focus } : undefined} />
        ))}
      </div>
      <div className="hp-hero-in">
        {children}
        <div className="hp-hero-side">
          {cur.adId || cur.sponsor ? <a className="hp-hero-cap" href={cur.href}>{caption}</a> : <Link className="hp-hero-cap" href={cur.href}>{caption}</Link>}
          {n > 1 && (
            <div className="hp-hero-dots">
              {slides.map((s, k) => <button key={s.key} type="button" aria-label={`Foto ${k + 1}: ${s.es}`} aria-current={k === i || undefined} onClick={() => go(k)} />)}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
