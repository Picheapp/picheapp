'use client';

import { NEARBY_MESSAGES, requestNearbyPosition } from '@/lib/nearby-location';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import Icon from './Icon';

/** Pide la ubicación del navegador y ordena los resultados por distancia. */
export default function NearMeButton({ className = 'pill-btn' }: { className?: string }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const on = params.has('lat');

  function go(next: URLSearchParams) {
    next.delete('p');
    router.push(`${path}?${next.toString()}`);
  }

  async function click() {
    setErr('');
    const next = new URLSearchParams(params.toString());
    if (on) {
      next.delete('lat');
      next.delete('lng');
      next.delete('km');
      if (next.get('o') === 'distancia') next.delete('o');
      return go(next);
    }
    setBusy(true);
    const result = await requestNearbyPosition(navigator.geolocation);
    setBusy(false);
    if (result.error) return setErr(NEARBY_MESSAGES[result.error]);
    const [lat, lng] = result.point;
    next.set('lat', lat.toFixed(3));
    next.set('lng', lng.toFixed(3));
    next.set('o', 'distancia');
    go(next);
  }

  return (
    <>
      <button type="button" className={`${className}${on ? ' on' : ''}`} onClick={click} disabled={busy} aria-pressed={on}>
        <Icon name="route" size={15} /> {busy ? 'Buscando…' : on ? '✓ Cerca de mí' : 'Cerca de mí'}
      </button>
      {err ? <span className="sub" role="status">{err}</span> : null}
    </>
  );
}
