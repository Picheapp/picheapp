'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import CatIcon from '@/components/CatIcon';
import css from './steps.module.css';

export type Step = { key: string; label: string; hint: string; icon: string; alert?: boolean; pager?: boolean; content: ReactNode };
// Enlaces de antes (avisos y marcadores) que apuntaban a una parte de la página larga.
const OLD: Record<string, string> = { crear: 'tarjeta', 'qr-presentacion': 'tarjeta', 'contactos-connect': 'contactos', 'marca-connect': 'marca', citas: 'booking', 'boton-cita': 'cita', 'numeros-connect': 'numeros' };

/** Un paso a la vez. Los demás siguen montados, así no se pierde lo que se escribió sin guardar. */
export default function Steps({ steps, label }: { steps: Step[]; label: string }) {
  const paso = useSearchParams().get('paso');
  const at = Math.max(0, steps.findIndex(s => s.key === paso));
  const router = useRouter();
  const top = useRef<HTMLElement>(null);
  const url = (key: string) => {
    const q = new URLSearchParams(location.search);
    q.set('paso', key); q.delete('ok'); q.delete('error');
    return location.pathname + '?' + q;
  };
  useEffect(() => {
    const old = OLD[location.hash.slice(1)];
    if (old && !new URLSearchParams(location.search).has('paso')) router.replace(url(old), { scroll: false });
  }, [router]);
  const go = (i: number) => {
    if (i !== at) history.pushState(null, '', url(steps[i].key));
    top.current?.scrollIntoView({ block: 'start' });
    top.current?.focus({ preventScroll: true });
  };
  const now = steps[at];
  return <>
    <nav ref={top} tabIndex={-1} className={css.steps} aria-label={label}>
      <p>Paso {at + 1} de {steps.length}</p>
      <ol>{steps.map((s, i) => <li key={s.key}><button type="button" aria-current={i === at ? 'step' : undefined} onClick={() => go(i)}>
        <i aria-hidden="true"><CatIcon name={s.icon} size={20} /></i>
        <span>{i + 1}. {s.label}<small data-alert={s.alert || undefined}>{s.hint}</small></span>
      </button></li>)}</ol>
    </nav>
    {steps.map((s, i) => <div key={s.key} className={css.panel} hidden={i !== at}>{s.content}</div>)}
    {now.pager !== false && <div className={css.pager}>
      {at > 0 && <button type="button" onClick={() => go(at - 1)}>Anterior</button>}
      {at < steps.length - 1 && <button type="button" className={css.next} onClick={() => go(at + 1)}>Siguiente: {steps[at + 1].label}</button>}
    </div>}
  </>;
}
