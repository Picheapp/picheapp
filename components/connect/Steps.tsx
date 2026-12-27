'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import CatIcon from '@/components/CatIcon';
import css from './steps.module.css';

export type Step = { key: string; label: string; hint: string; icon: string; alert?: boolean; pager?: boolean; content: ReactNode };
// Enlaces de antes (avisos y marcadores) que apuntaban a una parte de la página larga.
const OLD: Record<string, string> = { crear: 'tarjeta', 'qr-presentacion': 'tarjeta', 'contactos-connect': 'contactos', 'marca-connect': 'marca', citas: 'booking', 'boton-cita': 'cita', 'numeros-connect': 'numeros' };

/** Un paso a la vez. Los demás siguen montados, así no se pierde lo que se escribió sin guardar. */
export default function Steps({ steps, label, start, alias }: { steps: Step[]; label: string; start?: string; alias?: Record<string, string> }) {
  const paso = useSearchParams().get('paso') ?? start;
  const at = Math.max(0, steps.findIndex(s => s.key === paso));
  const router = useRouter();
  const top = useRef<HTMLElement>(null);
  const url = (key: string) => {
    const q = new URLSearchParams(location.search);
    q.set('paso', key); q.delete('ok'); q.delete('error');
    return location.pathname + '?' + q;
  };
  useEffect(() => {
    const map = { ...OLD, ...alias };
    const old = map[location.hash.slice(1)];
    if (old && !new URLSearchParams(location.search).has('paso')) router.replace(url(old) + location.hash, { scroll: false });
    // Un enlace "#seccion" dentro de la página abre su pestaña.
    const onHash = () => { const k = map[location.hash.slice(1)]; if (k) history.replaceState(null, '', url(k) + location.hash); };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, [router, alias]);
  const go = (i: number) => {
    if (i !== at) history.pushState(null, '', url(steps[i].key));
    top.current?.scrollIntoView({ block: 'start' });
    top.current?.focus({ preventScroll: true });
  };
  return <>
    <nav ref={top} tabIndex={-1} className={css.steps} aria-label={label}>
      <ol>{steps.map((s, i) => <li key={s.key}><button type="button" aria-current={i === at ? 'page' : undefined} onClick={() => go(i)} title={s.hint}>
        <i aria-hidden="true"><CatIcon name={s.icon} size={18} /></i>
        <span>{s.label}{s.alert && <b className={css.badge}>{s.hint.match(/^\d+/)?.[0] ?? '!'}</b>}</span>
      </button></li>)}</ol>
    </nav>
    {steps.map((s, i) => <div key={s.key} className={css.panel} hidden={i !== at}>{s.content}</div>)}
  </>;
}
