'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import './tv.css';

export type TvCard = { id: string; youtube_id: string; title: string; listing?: { id: string; name: string } | null };

/** Slider de entrevistas de Pichea TV. Toca un video para verlo ahí mismo. */
export default function TvSlider({ items, title = 'Pichea TV', more = '/tv' }: { items: TvCard[]; title?: string; more?: string | null }) {
  const [playing, setPlaying] = useState<string | null>(null);
  const track = useRef<HTMLDivElement>(null);
  if (!items.length) return null;
  const move = (dir: number) => {
    const el = track.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' });
  };
  return (
    <div className="tv-wrap">
      <div className="section-title">
        <h2>
          <span className="tv-badge">TV</span> {title}
        </h2>
        <div className="row gap-8">
          {items.length > 1 && (
            <>
              <button type="button" className="tv-arrow" onClick={() => move(-1)} aria-label="Anterior">
                ‹
              </button>
              <button type="button" className="tv-arrow" onClick={() => move(1)} aria-label="Siguiente">
                ›
              </button>
            </>
          )}
          {more && <Link href={more}>Ver todo</Link>}
        </div>
      </div>
      <div className="tv-track" ref={track}>
        {items.map((v) => (
          <article key={v.id} className="tv-card">
            <div className="tv-media">
              {playing === v.id ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${v.youtube_id}?autoplay=1&rel=0`}
                  title={v.title}
                  allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <button type="button" className="tv-thumb" onClick={() => setPlaying(v.id)} aria-label={`Ver ${v.title}`} style={{ backgroundImage: `url(https://i.ytimg.com/vi/${v.youtube_id}/hqdefault.jpg)` }}>
                  <span className="tv-play" aria-hidden="true">
                    ▶
                  </span>
                </button>
              )}
            </div>
            <div className="tv-body">
              <b>{v.title}</b>
              {v.listing ? (
                <Link href={`/negocio/${v.listing.id}`} className="tv-biz">
                  Ver {v.listing.name}
                </Link>
              ) : (
                <span className="sub">Entrevista de Pichea TV</span>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
