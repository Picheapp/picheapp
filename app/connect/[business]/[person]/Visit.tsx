'use client';
import { useEffect } from 'react';
// Cuenta la visita una vez por sesión, para que recargar no infle los números.
export default function Visit({ id }: { id: string }) {
  useEffect(() => {
    try { if (sessionStorage.getItem('visita:' + id)) return; sessionStorage.setItem('visita:' + id, '1'); } catch {}
    navigator.sendBeacon?.('/connect/c/' + id + '/hit', 'view');
  }, [id]);
  return null;
}
