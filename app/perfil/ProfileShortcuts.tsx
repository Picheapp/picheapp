import Link from 'next/link';
import Icon from '@/components/Icon';
import { TabIcon } from '@/components/Dash';
import { T, Tx } from '@/components/I18n';
import { dashboardTabGroups, type DashboardTab } from '@/components/dashboard-tab-groups';
import styles from './profile-layout.module.css';

const quickKeys = ['reservas', 'favoritos', 'recompensas', 'ajustes'] as const;

export default function ProfileShortcuts({ tabs, tab }: { tabs: DashboardTab[]; tab: string }) {
  const groups = dashboardTabGroups('/perfil', tabs) ?? [];
  const favorites = quickKeys.flatMap(key => tabs.filter(entry => entry.key === key));
  const sectionLink = (entry: DashboardTab, compact = false) => (
    <Link key={entry.key} href={entry.href || `/perfil?tab=${entry.key}`} prefetch={false} aria-current={entry.key === tab ? 'page' : undefined}>
      <TabIcon k={entry.key}/>
      <span>{compact && entry.key === 'recompensas' ? <T es="Puntos" en="Rewards"/> : <Tx text={entry.label}/>}</span>
      {entry.badge ? <small>{entry.badge}</small> : null}
    </Link>
  );
  return (
    <nav className={styles.profileShortcuts} aria-labelledby="profile-shortcut-title">
      <h2 id="profile-shortcut-title"><T es="Tus secciones" en="Your sections"/></h2>
      <div className={styles.quickIcons}>{favorites.map(entry => sectionLink(entry, true))}</div>
      <details className={styles.allSections}>
        <summary>
          <T es="Ver todas las secciones" en="View all sections"/>
          <Icon name="chevron" size={18}/>
        </summary>
        <div className={styles.sectionGroups}>
          {groups.map(group => (
            <div key={group.label}>
              <h3><Tx text={group.label}/></h3>
              <div className={styles.sectionLinks}>{group.tabs.map(entry => sectionLink(entry))}</div>
            </div>
          ))}
        </div>
      </details>
    </nav>
  );
}
