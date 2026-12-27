import PanelShortcuts from '@/components/PanelShortcuts';
import Link from 'next/link';
import type { ReactNode } from 'react';
import Icon from '@/components/Icon';
import { DashHero, DTabs, Empty, Notice, PANEL_TABS } from '@/components/Dash';
import type { Session } from '@/lib/auth';
import { filterTabsByAreas } from '@/lib/business-areas';
import { sectionsFor } from '@/lib/fsm-data';
import ZohoFrame from '@/components/panel/ZohoFrame';

export default async function PanelShell({
  se,
  tab,
  subtitle,
  ok,
  error,
  empty,
  title,
  children,
}: {
  se: Session;
  tab: string;
  subtitle: ReactNode;
  ok?: ReactNode;
  error?: ReactNode;
  empty?: boolean;
  title?: string;
  children: ReactNode;
}) {
  const tabs = filterTabsByAreas(PANEL_TABS, await sectionsFor(se));
  return (
    <>
      <DashHero
        title="Mi negocio"
        subtitle={subtitle}
        s={se}
        active="/panel"
        action={
          <Link href="/publicar" className="icon-btn" aria-label="Añadir negocio" style={{ background: '#F52235' }}>
            <Icon name="plus" size={20} stroke={2.4} />
          </Link>
        }
      />
      <DTabs base="/panel" tab={tab} tabs={tabs} desktopOnly />
      <ZohoFrame base="/panel" tab={tab} tabs={tabs} subtitle={subtitle} title={title} bare={tab === 'connect'}>
        {ok && <Notice>{ok}</Notice>}
        {error && <Notice kind="err">{error}</Notice>}
        {empty ? <Empty cta={{ href: '/publicar', label: 'Publicar mi negocio' }}>Publica o reclama tu negocio primero.</Empty> : children}
      </ZohoFrame>
      <PanelShortcuts base="/panel" tab={tab} tabs={tabs} />
    </>
  );
}

export function ListingSelect({ listings, name = 'listing_id' }: { listings: { id: string; name: string }[]; name?: string }) {
  return (
    <div className="field">
      <label htmlFor={name}>Negocio</label>
      <select id={name} name={name}>
        {listings.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        ))}
      </select>
    </div>
  );
}
