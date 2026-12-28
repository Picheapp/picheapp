import Link from 'next/link';
import type { ReactNode } from 'react';
import { TabIcon } from '@/components/Dash';
import KeepActive from './KeepActive';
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
  const settings = tabs.find(t => t.key === 'configuracion' || t.key === 'ajustes');
  return <div className="zp" data-tab={tab}>
    {!bare && (current || title) && <header className="zp-head">
      <div className="zp-head-text">
        <p className="zp-kicker"><Tx text={root} />{group ? <> · <Tx text={group.label} /></> : null}</p>
        <h1><span className="zp-head-icon" aria-hidden="true"><TabIcon k={tab} /></span><Tx text={title ?? current?.label ?? ''} /></h1>
        {subtitle && <p className="zp-sub">{subtitle}</p>}
      </div>
      {settings && settings.key !== tab && <Link className="zp-gear" href={settings.href || `${base}?tab=${settings.key}`}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></svg>
        <Tx text="Configuración" />
      </Link>}
      {group && group.tabs.length > 1 && <nav className="zp-mods" aria-label={group.label}>
        <KeepActive tab={tab} />
        {group.tabs.map(t => <Link key={t.key} href={t.href || `${base}?tab=${t.key}`} aria-current={t.key === tab && !title ? 'page' : undefined}>
          <Tx text={t.label} />{t.badge ? <em>{t.badge}</em> : null}
        </Link>)}
      </nav>}
    </header>}
    {children}
  </div>;
}
