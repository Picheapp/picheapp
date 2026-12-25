'use client';
import { useEffect } from 'react';
// Cuenta la visita una vez por sesión, para que recargar no infle los números.
// Si llegó por el código QR o por NFC, también cuenta el escaneo.
export default function Visit({ id }: { id: string }) {
  useEffect(() => {
    try { if (sessionStorage.getItem('visita:' + id)) return; sessionStorage.setItem('visita:' + id, '1'); } catch {}
    navigator.sendBeacon?.('/connect/c/' + id + '/hit', 'view');
    const from = new URLSearchParams(location.search).get('from');
    if (from === 'qr' || from === 'nfc') navigator.sendBeacon?.('/connect/c/' + id + '/hit', from);
  }, [id]);
  return null;
}
