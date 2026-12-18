'use client';

import { useEffect, useState } from 'react';
import PushToggle, { pushState } from './PushToggle';

const KEY = 'pichea-push-prompt';

/** Aviso pequeño en el inicio para quien entró a su cuenta y todavía no activó las notificaciones. Se puede cerrar. */
export default function PushPrompt() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      const t = Number(localStorage.getItem(KEY) || 0);
      if (t && Date.now() - t < 14 * 24 * 3600 * 1000) return; // lo cerró hace menos de 2 semanas
    } catch {}
    Promise.all([fetch('/api/push').then((r) => r.json()), pushState()])
      .then(([cfg, st]) => {
        if (cfg.signedIn && (cfg.web || cfg.native) && st === 'off') setShow(true);
      })
      .catch(() => {});
  }, []);

  if (!show) return null;
  return (
    <section className="section push-prompt">
      <PushToggle compact />
      <button
        type="button"
        className="push-x"
        aria-label="Cerrar"
        onClick={() => {
          try {
            localStorage.setItem(KEY, String(Date.now()));
          } catch {}
          setShow(false);
        }}
      >
        ×
      </button>
    </section>
  );
}
