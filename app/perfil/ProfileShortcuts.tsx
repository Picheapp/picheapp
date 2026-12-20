import PanelShortcuts from '@/components/PanelShortcuts';
import type { DashboardTab } from '@/components/dashboard-tab-groups';

export default function ProfileShortcuts({ tabs, tab }: { tabs: DashboardTab[]; tab: string }) {
  return <PanelShortcuts base="/perfil" tabs={tabs} tab={tab}/>;
}
