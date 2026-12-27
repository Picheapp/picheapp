import Link from 'next/link';
import type { ReactNode } from 'react';
import { Ic } from '@/components/connect/Overview';
import { Tx } from '@/components/I18n';
import css from './settings-hub.module.css';

/** Página de Configuración estilo Zoho: cada grupo es una tarjeta con sus opciones como mosaicos. */
export type SettingsItem = { label: string; note: string; href: string; icon: string };
export type SettingsGroup = { title: string; sub?: string; items: SettingsItem[] };

export default function SettingsHub({ groups, top }: { groups: SettingsGroup[]; top?: ReactNode }) {
  return <div className={css.hub}>
    {top}
    <div className={css.grid}>
      {groups.filter(g => g.items.length).map(g => <section key={g.title} className={css.card}>
        <h2><Tx text={g.title} /></h2>
        {g.sub && <p className={css.sub}><Tx text={g.sub} /></p>}
        <div className={css.items}>
          {g.items.map(i => <Link key={i.href + i.label} href={i.href} className={css.item}>
            <span className={css.ic}><Ic n={i.icon} s={18} /></span>
            <span className={css.txt}><strong><Tx text={i.label} /></strong><small><Tx text={i.note} /></small></span>
            <Ic n="chev" s={16} />
          </Link>)}
        </div>
      </section>)}
    </div>
  </div>;
}

/** Tarjeta suelta para un ajuste que se cambia ahí mismo (por ejemplo, las notificaciones). */
export function SettingsCard({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return <section className={css.card}>
    <h2><Tx text={title} /></h2>
    {sub && <p className={css.sub}><Tx text={sub} /></p>}
    <div className={css.inline}>{children}</div>
  </section>;
}
