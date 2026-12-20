'use client';
import { T,Tx } from './I18n';

import { useState } from 'react';
import type { DbListing } from '@/lib/db';
import { ListingCard } from './ListingCard';

/** "Recomendados" del home: primero los que pagan; con un toque, ordena por lo que está cerca de verdad. */
export default function NearYou({ picks }: { picks: DbListing[] }) {
  const [near, setNear] = useState<(DbListing & { d: number })[] | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  function locate() {
    if (!navigator.geolocation) return setState('error');
    setState('loading');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const r = await fetch(`/api/near?lat=${pos.coords.latitude}&lng=${pos.coords.longitude}&foto=1`);
          setNear((await r.json()) as (DbListing & { d: number })[]);
          setState('idle');
        } catch {
          setState('error');
        }
      },
      () => setState('error'),
      { timeout: 10000, maximumAge: 300000 },
    );
  }
  const list = near || picks;
  return (
    <>
      <div className="section-title">
        <h2>{near ? <T es="📍 Cerca de ti" en="📍 Near you"/> : <Tx text="Recomendados"/>}</h2>
        {near ? (
          <button type="button" className="link-btn" onClick={() => setNear(null)}>
            Ver recomendados
          </button>
        ) : (
          <button type="button" className="link-btn" onClick={locate}>
            {state === 'loading' ? 'Buscando…' : '📍 Cerca de mí'}
          </button>
        )}
      </div>
      {state === 'error' && <span className="sub">No pudimos ver tu ubicación. Actívala en el navegador.</span>}
      <div className="hscroll home-desktop-tiles home-recommended-tiles">
        {list.map((l) => (
          <div key={l.id} style={{ position: 'relative', flexShrink: 0 }}>
            <ListingCard l={l} />
            {'d' in l && <span className="km-badge">{(l as { d: number }).d < 1 ? `${Math.round((l as { d: number }).d * 1000)} m` : `${(l as { d: number }).d.toFixed(1)} km`}</span>}
          </div>
        ))}
      </div>
    </>
  );
}
