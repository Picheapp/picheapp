'use client';

import { useEffect, useState } from 'react';
import { openState, type Week } from '@/lib/hours';

/** "Abierto · cierra 6 PM" / "Cerrado · abre mañana 9 AM". Se calcula en el navegador para que esté al día. */
export default function OpenBadge({ week, compact = false }: { week: Week | null; compact?: boolean }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  if (!week || !now) return null;
  const s = openState(week, now);
  if (!s) return null;
  const [head, ...rest] = s.label.split(' · ');
  return (
    <span className={`open-badge ${s.open ? 'is-open' : 'is-closed'}`}>
      <span className="dot" aria-hidden="true" />
      <b>{head}</b>
      {!compact && rest.length ? <span> · {rest.join(' · ')}</span> : null}
    </span>
  );
}
