import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import Icon, { type IconName } from './Icon';
import { TabIcon } from './Dash';
import { T, Tx } from './I18n';
import { dashboardTabGroups, type DashboardTab } from './dashboard-tab-groups';
import styles from './panel-shortcuts.module.css';

type Shortcut = DashboardTab & { en?: string; icon?: IconName };
type Section = { label: string; en?: string; tabs: readonly Shortcut[] };
type PanelBase = '/perfil' | '/admin' | '/panel' | '/vender' | '/sistema';
const quickKeys: Record<PanelBase, readonly string[]> = {
  '/perfil': ['reservas', 'favoritos', 'recompensas', 'ajustes'],
  '/admin': ['estadisticas', 'negocios', 'usuarios', 'reportes'],
  '/panel': ['estadisticas', 'reservas', 'tienda', 'anuncios'],
  '/vender': ['resumen', 'anuncios', 'mensajes'],
  '/sistema': ['resumen', 'usuarios', 'roles', 'ajustes'],
};
const shortLabels: Record<string, readonly [string, string]> = {
  estadisticas: ['Datos', 'Analytics'],
  recompensas: ['Puntos', 'Rewards'],
  mensajes: ['Interesados', 'Leads'],
};

export function CompactSectionMenu({ base, tab, groups, quick, inHub }: {
  base: string; tab?: string; groups: readonly Section[]; quick: readonly Shortcut[]; inHub?: boolean;
}) {
  function sectionLink(entry: Shortcut, compact = false) {
    const short = compact && shortLabels[entry.key];
    const current = entry.key === tab ? 'page' : undefined;
    const content: ReactNode = <>
      {entry.icon ? <span className="dt-ic" aria-hidden="true"><Icon name={entry.icon} size={17}/></span> : <TabIcon k={entry.key}/>}
      <span>{short ? <T es={short[0]} en={short[1]}/> : entry.en ? <T es={entry.label} en={entry.en}/> : <Tx text={entry.label}/>}</span>
      {entry.badge ? <small>{entry.badge}</small> : null}
    </>;
    // This existing route must bypass the client router if the dashboard is stale.
    if (base === '/admin' && entry.key === 'estadisticas') {
      return <a key={entry.key} href="/admin/estadisticas" aria-current={current}>{content}</a>;
    }
    return <Link key={entry.key} href={entry.href || `${base}?tab=${entry.key}`} prefetch={false} aria-current={current}>{content}</Link>;
  }
  return (
    <nav className={`${styles.profileShortcuts}${inHub ? ' ' + styles.inHub : ''}`} aria-labelledby="panel-shortcut-title">
      <h2 id="panel-shortcut-title"><T es="Tus secciones" en="Your sections"/></h2>
      <div className={styles.quickIcons} style={{ '--shortcut-columns': quick.length || 1 } as CSSProperties}>{quick.map(entry => sectionLink(entry, true))}</div>
      <details className={styles.allSections}>
        <summary>
          <T es="Ver todas las secciones" en="View all sections"/>
          <Icon name="chevron" size={18}/>
        </summary>
        <div className={styles.sectionGroups}>
          {groups.map(group => (
            <div key={group.label}>
              <h3>{group.en ? <T es={group.label} en={group.en}/> : <Tx text={group.label}/>}</h3>
              <div className={styles.sectionLinks}>{group.tabs.map(entry => sectionLink(entry))}</div>
            </div>
          ))}
        </div>
      </details>
    </nav>
  );
}

export default function PanelShortcuts({ base, tab, tabs }: { base: PanelBase; tab: string; tabs: DashboardTab[] }) {
  const groups = dashboardTabGroups(base, tabs) ?? [];
  const quick = quickKeys[base].flatMap(key => tabs.filter(entry => entry.key === key));
  return <CompactSectionMenu base={base} groups={groups} quick={quick} tab={tab}/>;
}
