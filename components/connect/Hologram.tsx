'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { T } from '@/components/I18n';
import { attachTilt } from './tilt';
import css from './card.module.css';

type Orientation = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> };

export default function Hologram({ children, background }: { children: ReactNode; background: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const [permission, setPermission] = useState<'auto' | 'ask' | 'granted' | 'denied'>('auto');
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sensor = navigator.maxTouchPoints > 0 ? window.DeviceOrientationEvent as Orientation | undefined : undefined;
    const ask = !!sensor?.requestPermission && permission === 'auto';
    if (ask) setPermission('ask');
    let stop: (() => void) | undefined;
    const update = () => {
      stop?.();
      if (!reduced.matches) {
        stop = attachTilt(el, !!sensor && !ask && (permission === 'auto' || permission === 'granted'));
      }
    };
    update();
    reduced.addEventListener('change', update);
    return () => { reduced.removeEventListener('change', update); stop?.(); };
  }, [permission]);

  async function enable() {
    try {
      // Safari requiere que la solicitud salga directamente de un toque.
      const result = await (window.DeviceOrientationEvent as Orientation).requestPermission?.();
      setPermission(result === 'granted' ? 'granted' : 'denied');
    } catch {
      setPermission('denied');
    }
  }

  return <div ref={frame} className={css.frame}>
    <div className={css.holo} style={{ backgroundColor: background }}>{children}</div>
    {permission === 'ask' && <button type="button" className={css.motion} onClick={enable}>
      <svg width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none" aria-hidden="true">
        <rect x="6" y="3" width="12" height="18" rx="3" transform="rotate(18 12 12)" />
        <path d="M2 9Q2 4 6 2M22 15Q22 20 18 22" />
      </svg>
      <T es="Activar inclinación" en="Enable tilt" />
    </button>}
    {permission === 'denied' && <span role="status" className={css.motion}><T es="Desliza el dedo para girar" en="Drag to tilt" /></span>}
  </div>;
}
