'use client';

import Link from 'next/link';
import { useState } from 'react';

export type StoryItem = { id: string; url: string; kind: string; caption: string | null; listing_id: string; name?: string; logo?: string | null };

/** Historias de 24 horas: círculos que abren un visor a pantalla completa. */
export default function Stories({ items, showNames = false }: { items: StoryItem[]; showNames?: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!items.length) return null;
  const cur = open === null ? null : items[open];
  const next = () => setOpen((i) => (i === null || i + 1 >= items.length ? null : i + 1));
  return (
    <>
      <div className="hscroll stories" style={{ gap: 12 }}>
        {items.map((s, i) => (
          <button key={s.id} type="button" className="story-dot" onClick={() => setOpen(i)} aria-label={`Ver historia${s.name ? ` de ${s.name}` : ''}`}>
            <span style={{ backgroundImage: `url(${s.kind === 'image' ? s.url : s.logo || ''})` }}>{s.kind === 'video' && !s.logo ? '▶' : ''}</span>
            {showNames && <small>{s.name}</small>}
          </button>
        ))}
      </div>
      {cur && (
        <div className="story-view" role="dialog" aria-modal="true" onClick={next}>
          <button type="button" className="story-x" onClick={(e) => { e.stopPropagation(); setOpen(null); }} aria-label="Cerrar">
            ×
          </button>
          {cur.kind === 'video' ? (
            <video key={cur.id} src={cur.url} autoPlay playsInline controls={false} onEnded={next} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={cur.id} src={cur.url} alt={cur.caption || ''} />
          )}
          <div className="story-cap" onClick={(e) => e.stopPropagation()}>
            {cur.name && (
              <Link href={`/negocio/${cur.listing_id}`}>
                <b>{cur.name}</b>
              </Link>
            )}
            {cur.caption && <span>{cur.caption}</span>}
          </div>
        </div>
      )}
    </>
  );
}
