'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { T } from './I18n';

export default function ShortcutDisclosure({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const region = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (open) region.current?.focus({ preventScroll: true });
  }, [open]);

  const toggle = () => {
    if (open) {
      setOpen(false);
      requestAnimationFrame(() => {
        document.getElementById(id + '-toggle')?.scrollIntoView({ block: 'nearest' });
      });
    } else {
      setOpen(true);
    }
  };

  return (
    <div className="pichea-shortcut-more">
      <div id={id} ref={region} hidden={!open} tabIndex={-1} aria-label="Categorías">
        {children}
      </div>
      <button id={id + '-toggle'} type="button" className="pichea-shortcut-toggle" aria-expanded={open} aria-controls={id} onClick={toggle}>
        {open ? <T es="Ver menos" en="Show less" /> : <T es="Ver todas" en="See all" />}
        <span aria-hidden="true">{open ? '⌃' : '⌄'}</span>
      </button>
    </div>
  );
}
