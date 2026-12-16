'use client';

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

  function click() {
    const next = new URLSearchParams(params.toString());
    if (on) {
      next.delete('lat');
      next.delete('lng');
      next.delete('km');
      if (next.get('o') === 'distancia') next.delete('o');
      return go(next);
    }
    if (!navigator.geolocation) return setErr('Tu navegador no comparte ubicación.');
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        next.set('lat', pos.coords.latitude.toFixed(3));
        next.set('lng', pos.coords.longitude.toFixed(3));
        next.set('o', 'distancia');
        setBusy(false);
        go(next);
      },
      () => {
        setBusy(false);
        setErr('No pudimos ver tu ubicación. Revisa el permiso del navegador.');
      },
      { timeout: 10000, maximumAge: 300000 },
    );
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
