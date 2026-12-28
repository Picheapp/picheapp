import type { ReactNode } from 'react';
import { DashHero, DTabs, Notice, PANEL_TABS } from '@/components/Dash';
import PanelShortcuts from '@/components/PanelShortcuts';
import ZohoFrame from '@/components/panel/ZohoFrame';
import { PROFILE_TABS, systemTabs } from '@/components/panel/panel-tabs';
import { ADMIN_V3_TABS } from '@/app/admin/estadisticas/tabs';
import { filterTabsByAreas } from '@/lib/business-areas';
import { sectionsFor } from '@/lib/fsm-data';
import { getSession } from '@/lib/auth';

const HERO = { '/panel': 'Mi negocio', '/perfil': 'Mi cuenta', '/admin': 'Administración', '/sistema': 'Sistema' } as const;

/** Marco de tablero para las páginas internas de un panel: mismo encabezado, menú y accesos que la página principal.
    El permiso lo revisa cada página antes de llegar aquí; esto solo dibuja. */
export default async function SubShell({ base, tab, title, subtitle, back, ok, error, children }: {
  base: keyof typeof HERO; tab: string; title?: string; subtitle?: ReactNode; back?: string; ok?: ReactNode; error?: ReactNode; children: ReactNode;
}) {
  const se = await getSession();
  const tabs = base === '/perfil' ? PROFILE_TABS : base === '/sistema' ? systemTabs() : base === '/admin' ? ADMIN_V3_TABS : se ? filterTabsByAreas(PANEL_TABS, await sectionsFor(se)) : PANEL_TABS;
  return (
    <>
      <DashHero title={HERO[base]} s={se ?? undefined} active={base} back={back ?? base} />
      <DTabs base={base} tab={tab} tabs={[...tabs]} desktopOnly />
      <ZohoFrame base={base} tab={tab} tabs={[...tabs]} title={title} subtitle={subtitle}>
        {ok && <Notice>{ok}</Notice>}
        {error && <Notice kind="err">{error}</Notice>}
        {children}
      </ZohoFrame>
      <PanelShortcuts base={base} tab={tab} tabs={[...tabs]} />
    </>
  );
}
