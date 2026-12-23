'use client';

import { useRef, useState } from 'react';

/** Guarda la ubicación del teléfono como la del cliente (cuando el técnico está en la casa). */
export default function HereButton({ id, action }: { id: string; action: (f: FormData) => Promise<void> }) {
  const form = useRef<HTMLFormElement>(null);
  const lat = useRef<HTMLInputElement>(null);
  const lng = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const go = () => {
    if (!('geolocation' in navigator)) return setMsg('Este teléfono no comparte la ubicación.');
    setMsg('Buscando tu ubicación…');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (lat.current && lng.current && form.current) {
          lat.current.value = String(p.coords.latitude);
          lng.current.value = String(p.coords.longitude);
          form.current.requestSubmit();
        }
      },
      () => setMsg('No se pudo leer la ubicación. Revisa el permiso del navegador.'),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };
  return (
    <form ref={form} action={action} style={{ display: 'grid', gap: 4 }}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="lat" ref={lat} />
      <input type="hidden" name="lng" ref={lng} />
      <button type="button" className="btn-s ghost" onClick={go}>
        Estoy aquí: guardar esta ubicación
      </button>
      {msg && (
        <small className="sub" role="status">
          {msg}
        </small>
      )}
    </form>
  );
}
