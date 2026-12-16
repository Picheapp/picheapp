'use client';

import { useEffect, useState } from 'react';

/** Resumen de reseñas escrito por Pichea AI (solo si hay 3+ reseñas). */
export default function AiSummary({ id }: { id: string }) {
  const [s, setS] = useState<string | null>(null);
  useEffect(() => {
    fetch(`/api/ai/resumen?id=${encodeURIComponent(id)}`)
      .then((r) => r.json())
      .then((j: { summary: string | null }) => setS(j.summary))
      .catch(() => {});
  }, [id]);
  if (!s) return null;
  return (
    <div className="info" style={{ borderLeft: '3px solid var(--red)' }}>
      <b>✨ Lo que dicen los clientes</b>
      <br />
      {s}
      <div className="sub" style={{ fontSize: 11, marginTop: 4 }}>Resumen hecho por Pichea AI a partir de las reseñas.</div>
    </div>
  );
}
