'use client';

import { NEARBY_MESSAGES, requestNearbyPosition } from '@/lib/nearby-location';
import { T } from './I18n';

import { useState } from 'react';
import type { DbListing } from '@/lib/db';
import { ListingCard } from './ListingCard';

/** "Recomendados" del home: primero los que pagan; con un toque, ordena por lo que está cerca de verdad. */
export default function NearYou({ picks }: { picks: DbListing[] }) {
  const [near, setNear] = useState<(DbListing & { d: number })[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function locate() {
    setBusy(true);
    setMessage('');
    const result = await requestNearbyPosition(navigator.geolocation);
    try {
      if (result.error) return setMessage(NEARBY_MESSAGES[result.error]);
      const [lat, lng] = result.point;
      const r = await fetch(`/api/near?lat=${lat.toFixed(3)}&lng=${lng.toFixed(3)}&foto=1`);
      if (!r.ok) throw new Error('nearby search failed');
      setNear(await r.json() as (DbListing & { d: number })[]);
    } catch {
      setMessage('No pudimos cargar los negocios cercanos. Intenta otra vez.');
    } finally {
      setBusy(false);
    }
  }
  const list = near || picks;
  return (
    <>
      <div className="section-title">
        <h2>{near ? <T es="Negocios cerca de ti" en="Businesses near you"/> : <T es="Negocios recomendados" en="Recommended businesses"/>}</h2>
        {near ? (
          <button type="button" className="link-btn" onClick={() => setNear(null)}>
            Ver recomendados
          </button>
        ) : (
          <button type="button" className="link-btn" onClick={locate} disabled={busy}>
            {busy ? <T es="Buscando…" en="Searching…"/> : <T es="📍 Más cercanos" en="📍 Nearest"/>}
          </button>
        )}
      </div>
      {message && <span className="sub" role="status">{message}</span>}
      {near?.length === 0 && <span className="sub" role="status">No encontramos negocios con foto cerca de tu ubicación.</span>}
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
