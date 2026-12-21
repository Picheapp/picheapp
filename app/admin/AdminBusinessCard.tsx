import Link from 'next/link';
import { ActBtn } from '@/components/Dash';
import DashboardBusinessCard, { type DashboardBusiness } from '@/components/DashboardBusinessCard';
import { adminListing } from '@/app/actions/more';

export type AdminBusinessListing = DashboardBusiness & { featured: boolean; verified: boolean; claimed: boolean; plan: string; plan_until: string | null };

export default function AdminBusinessCard({ l }: { l: AdminBusinessListing }) {
  return <DashboardBusinessCard business={l} badges={<>
    {l.verified && <span className="admin-tag verified">Verificado</span>}
    {l.featured && <span className="admin-tag featured">Destacado</span>}
    {!l.claimed && <span className="admin-tag">Sin reclamar</span>}
  </>} actions={<>
        {l.status === 'approved' && <Link href={`/panel/retirar/${encodeURIComponent(l.id)}?origen=admin`} prefetch={false} className="btn-s ghost">Retirar ficha</Link>}
        {l.status === 'pending' ? <>
          <ActBtn action={adminListing} fields={{ id: l.id, action: 'approve' }} label="Aprobar" kind="green" />
          <ActBtn action={adminListing} fields={{ id: l.id, action: 'reject' }} label="Rechazar" kind="ghost" />
          <ActBtn action={adminListing} fields={{ id: l.id, action: 'verify', value: String(!l.verified) }} label={l.verified ? 'Quitar verificación' : 'Verificar'} kind={l.verified ? 'ghost' : 'green'} />
        </> : <>
          {(l.featured || (['pro', 'premium'].includes(l.plan) && !!l.plan_until && new Date(l.plan_until).getTime() > Date.now())) && <ActBtn action={adminListing} fields={{ id: l.id, action: 'feature', value: String(!l.featured) }} label={l.featured ? 'Quitar destacado' : 'Destacar'} kind={l.featured ? 'ghost' : ''} />}
          <ActBtn action={adminListing} fields={{ id: l.id, action: 'verify', value: String(!l.verified) }} label={l.verified ? 'Quitar verificación' : 'Verificar'} kind={l.verified ? 'ghost' : 'green'} />
        </>}
  </>} />;
}
