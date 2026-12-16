import Link from 'next/link';
import type { ReactNode } from 'react';
import Icon from '@/components/Icon';
import { DashHero, DTabs, Empty, Notice, PANEL_TABS } from '@/components/Dash';
import type { Session } from '@/lib/auth';

export default function PanelShell({
  se,
  tab,
  subtitle,
  ok,
  error,
  empty,
  children,
}: {
  se: Session;
  tab: string;
  subtitle: string;
  ok?: string | null;
  error?: string | null;
  empty?: boolean;
  children: ReactNode;
}) {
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
      <DTabs base="/panel" tab={tab} tabs={PANEL_TABS} />
      {ok && <Notice>{ok}</Notice>}
      {error && <Notice kind="err">{error}</Notice>}
      {empty ? <Empty cta={{ href: '/publicar', label: 'Publicar mi negocio' }}>Publica o reclama tu negocio primero.</Empty> : children}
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
