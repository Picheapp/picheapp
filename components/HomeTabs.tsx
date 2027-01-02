'use client';

import { Children, useId, useRef, useState, type ReactNode } from 'react';
import { Tx } from './I18n';

/** Varias filas de negocios en una sola sección, con pestañas. Todo el contenido está en la página aunque no se vea. */
export default function HomeTabs({ tabs, children }: { tabs: string[]; children: ReactNode }) {
  const [on, setOn] = useState(0);
  const id = useId();
  const bar = useRef<HTMLDivElement>(null);
  const pick = (k: number) => {
    const next = (k + tabs.length) % tabs.length;
    setOn(next);
    bar.current?.querySelectorAll<HTMLButtonElement>('[role=tab]')[next]?.focus();
  };
  return (
    <>
      <div className="hp-tabs" role="tablist" ref={bar} onKeyDown={(e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); pick(on + 1); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); pick(on - 1); }
      }}>
        {tabs.map((t, k) => (
          <button key={t} type="button" role="tab" id={`${id}t${k}`} aria-controls={`${id}p${k}`} aria-selected={k === on} tabIndex={k === on ? 0 : -1} onClick={() => setOn(k)}><Tx text={t} /></button>
        ))}
      </div>
      {Children.toArray(children).map((c, k) => (
        <div key={k} role="tabpanel" id={`${id}p${k}`} aria-labelledby={`${id}t${k}`} hidden={k !== on}>{c}</div>
      ))}
    </>
  );
}
