'use client';

import { useEffect } from 'react';

/** Centra la categoría escogida en la fila, sin mover la página. */
export default function ScrollToCurrent({ rail, current }: { rail: string; current: string }) {
  useEffect(() => {
    const row = document.getElementById(rail);
    const on = row?.querySelector<HTMLElement>('[aria-current]');
    if (!row || !on) return;
    row.scrollLeft += on.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - on.offsetWidth) / 2;
  }, [rail, current]);
  return null;
}
