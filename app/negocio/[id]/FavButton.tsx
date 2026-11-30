'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon';

export default function FavButton({ id }: { id: string }) {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  useEffect(() => {
    fetch(`/api/fav?id=${encodeURIComponent(id)}`)
      .then((r) => r.json())
      .then((j: { on?: boolean }) => setOn(Boolean(j.on)))
      .catch(() => {});
  }, [id]);

  async function toggle() {
    if (busy) return;
    setBusy(true);
    try {
      const r = await fetch('/api/fav', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
      if (r.status === 401) {
        router.push(`/entrar?next=/negocio/${id}`);
        return;
      }
      const j = (await r.json()) as { on?: boolean };
      setOn(Boolean(j.on));
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: document.title, url });
      else await navigator.clipboard.writeText(url);
    } catch {
      /* cancelled */
    }
  }

  return (
    <>
      <button className="icon-btn light" aria-label="Compartir" onClick={share}>
        <Icon name="share" size={19} />
      </button>
      <button
        className="icon-btn light"
        aria-label={on ? 'Quitar de favoritos' : 'Guardar en favoritos'}
        aria-pressed={on}
        onClick={toggle}
        style={{ color: on ? '#F52235' : undefined }}
      >
        <Icon name="heart" size={19} fill={on ? '#F52235' : 'none'} />
      </button>
    </>
  );
}
