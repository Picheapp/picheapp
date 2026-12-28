'use client';
import { useEffect, useRef } from 'react';

/** Mueve la barra de pestañas para que la pestaña abierta siempre se vea en el celular. */
export default function KeepActive({ tab }: { tab: string }) {
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const nav = mark.current?.parentElement;
    const on = nav?.querySelector<HTMLElement>('[aria-current=page]');
    if (nav && on) nav.scrollLeft += on.getBoundingClientRect().left - nav.getBoundingClientRect().left - 40;
  }, [tab]);
  return <span ref={mark} hidden />;
}
