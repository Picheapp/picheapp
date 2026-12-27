import Link from 'next/link';
import type { ReactNode } from 'react';
import { TabIcon } from '@/components/Dash';
import { Tx } from '@/components/I18n';
import { dashboardTabGroups, type DashboardTab } from '@/components/dashboard-tab-groups';
import '@/components/zoho-panel.css';

/**
 * Marco de tablero para las pestañas de Mi negocio: encabezado con el título de la pestaña,
 * las demás pestañas de su grupo como accesos, y el contenido sobre un lienzo gris con tarjetas blancas.
 */
const ROOTS: Record<string, string> = { '/panel': 'Mi negocio', '/perfil': 'Mi cuenta', '/vender': 'Panel de vendedor', '/sistema': 'Sistema', '/admin': 'Admin' };

export default function ZohoFrame({ base, tab, tabs, subtitle, title, bare, children }: {
  base: string; tab: string; tabs: DashboardTab[]; subtitle?: ReactNode; title?: string; bare?: boolean; children: ReactNode;
}) {
  const root = ROOTS['/' + base.split('/')[1]] ?? 'Mi negocio';
  const groups = dashboardTabGroups(base, tabs) ?? [];
  const group = groups.find(g => g.tabs.some(t => t.key === tab));
  const current = tabs.find(t => t.key === tab);
  return <div className="zp" data-tab={tab}>
    {!bare && (current || title) && <header className="zp-head">
      <div className="zp-head-text">
        <p className="zp-kicker"><Tx text={root} />{group ? <> · <Tx text={group.label} /></> : null}</p>
        <h1><span className="zp-head-icon" aria-hidden="true"><TabIcon k={tab} /></span><Tx text={title ?? current?.label ?? ''} /></h1>
        {subtitle && <p className="zp-sub">{subtitle}</p>}
      </div>
      {group && group.tabs.length > 1 && <nav className="zp-mods" aria-label={group.label}>
        {group.tabs.map(t => <Link key={t.key} href={t.href || `${base}?tab=${t.key}`} aria-current={t.key === tab && !title ? 'page' : undefined}>
          <Tx text={t.label} />{t.badge ? <em>{t.badge}</em> : null}
        </Link>)}
      </nav>}
    </header>}
    {children}
  </div>;
}
