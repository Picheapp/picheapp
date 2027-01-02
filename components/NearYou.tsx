'use client';

import { NEARBY_MESSAGES, requestNearbyPosition } from '@/lib/nearby-location';
import { T,Tx } from './I18n';

import { useState } from 'react';
import type { DbListing } from '@/lib/db';
import HomeListingSlider from './HomeListingSlider';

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
        <h2>{near ? <T es="📍 Cerca de ti" en="📍 Near you"/> : <Tx text="Recomendados"/>}</h2>
        {near ? (
          <button type="button" className="link-btn" onClick={() => setNear(null)}>
            Ver recomendados
          </button>
        ) : (
          <button type="button" className="link-btn" onClick={locate} disabled={busy}>
            {busy ? 'Buscando…' : '📍 Cerca de mí'}
          </button>
        )}
      </div>
      {message && <span className="sub" role="status">{message}</span>}
      {near?.length === 0 && <span className="sub" role="status">No encontramos negocios con foto cerca de tu ubicación.</span>}
      <HomeListingSlider key={near ? 'near' : 'recommended'} items={list} className="hscroll home-desktop-tiles home-recommended-tiles" mode={near ? 'distance' : 'recommended'} />
    </>
  );
}
