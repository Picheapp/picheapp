'use client';

import { NEARBY_MESSAGES, requestNearbyPosition } from '@/lib/nearby-location';

import { useEffect, useState } from 'react';
import { TOWNS } from '@/lib/towns';

const KEY = 'pichea-ubicacion';
const MINUS = new Set(['de', 'del', 'la', 'las', 'los']);

export function bonito(s: string) {
  return s
    .split(' ')
    .map((w, i) => (i > 0 && MINUS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

// Pueblo o sector más cercano a un punto.
export function cercano(lat: number, lng: number) {
  let best = '';
  let d = Infinity;
  for (const [name, [a, b]] of Object.entries(TOWNS)) {
    const k = (a - lat) ** 2 + ((b - lng) * Math.cos((lat * Math.PI) / 180)) ** 2;
    if (k < d) {
      d = k;
      best = name;
    }
  }
  // Más de ~60 km de cualquier pueblo: no está en Puerto Rico.
  return d > 0.3 ? null : bonito(best);
}

export default function LocationChip() {
  const [lugar, setLugar] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [buscando, setBuscando] = useState(false);

  const pedir = async () => {
    setBuscando(true);
    setMessage('');
    const result = await requestNearbyPosition(navigator.geolocation);
    setBuscando(false);
    if (result.error) { setMessage(NEARBY_MESSAGES[result.error]); return; }
    const t = cercano(...result.point);
    if (!t) return;
    setLugar(t);
    try {
      localStorage.setItem(KEY, t);
      window.dispatchEvent(new Event('pichea:home-location-changed'));
    } catch {}
  };

  useEffect(() => {
    try {
      const g = localStorage.getItem(KEY);
      if (g) setLugar(g);
    } catch {}
    // Si ya dio permiso antes, se actualiza sola sin preguntar.
    navigator.permissions
      ?.query({ name: 'geolocation' as PermissionName })
      .then((s) => {
        if (s.state === 'granted') pedir();
      })
      .catch(() => {});
  }, []);

  return (
    <>
    <button disabled={buscando} type="button" className="loc-chip" onClick={pedir} aria-label="Usar mi ubicación">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" />
      </svg>
      <span className="loc-k">Estás en</span>
      <b>{buscando && !lugar ? 'Buscando…' : lugar ? `${lugar}, PR` : 'Activar ubicación'}</b>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
        <path d="m6 9 6 6 6-6" />
      </svg>
    </button>
    {message && <span className="sub" role="status">{message}</span>}
    </>
  );
}
