'use client';

import { useEffect } from 'react';

/** Cuenta una visita al perfil del negocio (para las estadísticas del dueño). */
export default function Hit({ id }: { id: string }) {
  useEffect(() => {
    const key = `pichea:hit:${id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {
      /* ignore */
    }
    fetch('/api/hit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, kind: 'view' }) }).catch(() => {});
  }, [id]);
  return null;
}

export function trackClick(id: string) {
  try {
    navigator.sendBeacon?.('/api/hit', new Blob([JSON.stringify({ id, kind: 'click' })], { type: 'application/json' }));
  } catch {
    /* ignore */
  }
}
