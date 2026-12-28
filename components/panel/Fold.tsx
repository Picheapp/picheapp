import type { ReactNode } from 'react';
import { Tx } from '@/components/I18n';

/** Formulario de crear plegado como botón, para que la lista salga primero. Se abre solo si no hay nada o si hubo un error. */
export default function Fold({ label, hint, open, id, plain, children }: { label: string; hint?: string; open?: boolean; id?: string; plain?: boolean; children: ReactNode }) {
  return (
    <details className={plain ? 'zp-fold plain' : 'zp-fold'} open={open} id={id}>
      <summary><i aria-hidden="true" /><span><b><Tx text={label} /></b>{hint && <small><Tx text={hint} /></small>}</span></summary>
      <div className="zp-fold-body">{children}</div>
    </details>
  );
}
