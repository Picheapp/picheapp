import SmartList from '@/components/panel/SmartList';
import ZohoFrame from '@/components/panel/ZohoFrame';
import PanelShortcuts from '@/components/PanelShortcuts';
import Link from 'next/link';
import { ActBtn, Chip, DashHero, DTabs, Notice, Sec } from '@/components/Dash';
import { BigStats } from '@/components/Charts';
import { db, getSettings, money, requireAdmin } from '@/lib/auth';
import { dealMoney, isLive, listDeals, type Voucher } from '@/lib/deals';
import { dealAdminAction } from '@/app/actions/deals';
import { activateV3 } from '@/app/actions/v3';
import { ADMIN_V3_TABS } from '../estadisticas/tabs';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ofertas — Admin Pichea' };

export default async function AdminOfertas({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; ver?: string }> }) {
  const sp = await searchParams;
  const se = await requireAdmin('/admin/ofertas');
  const status = sp.ver === 'todas' ? undefined : sp.ver === 'aprobadas' ? 'approved' : 'pending';
  const [{ deals, ready }, all, st] = await Promise.all([listDeals({ status }), listDeals(), getSettings()]);
  const pct = Number(st.deal_commission_pct ?? st.commission_pct) || 10;
  const c = db();
  let vouchers: Pick<Voucher, 'deal_id' | 'status' | 'amount' | 'qty'>[] = [];
  if (c && ready) {
    const { data } = await c.from('deal_vouchers').select('deal_id,status,amount,qty').in('status', ['paid', 'redeemed']).limit(10000);
    vouchers = (data as typeof vouchers) || [];
  }
  const total = dealMoney(vouchers, pct);
  const pending = all.deals.filter((d) => d.status === 'pending').length;

  return (
    <>
      <DashHero title="Administración" subtitle={`${pending} por aprobar`} s={se} active="/admin" back="/admin" />
      <DTabs base="/admin" tab="ofertas" tabs={ADMIN_V3_TABS} desktopOnly />
      <ZohoFrame base="/admin" tab="ofertas" tabs={ADMIN_V3_TABS} subtitle="Ofertas por aprobar, ventas y comisión">
      {sp.ok === 'activado' ? <Notice>Listo: ofertas pagadas activadas.</Notice> : sp.ok ? <Notice>Cambios guardados.</Notice> : null}
      {sp.error && <Notice kind="err">{sp.error}</Notice>}
      {!ready ? (
        <Sec last>
          <div className="panel">
            <h3>Activa las ofertas pagadas</h3>
            <p className="sub">Crea las tablas nuevas (estadísticas, Pichea TV, noticias y ofertas). No borra ni cambia nada de lo que ya existe.</p>
            <form action={activateV3}>
              <input type="hidden" name="back" value="/admin/ofertas" />
              <button className="cta" type="submit" style={{ height: 46, fontSize: 15 }}>
                Activar
              </button>
            </form>
          </div>
        </Sec>
      ) : (
        <>
          <Sec>
            <BigStats
              items={[
                { label: 'A la venta ahora', value: all.deals.filter(isLive).length },
                { label: 'Vendidas', value: total.sold.toLocaleString('es-PR'), hint: `${total.redeemed} usadas` },
                { label: 'Ventas', value: money(total.gross) },
                { label: `Comisión Pichea (${pct}%)`, value: money(total.fee), good: true },
              ]}
            />
            <p className="st-note">La comisión usa el ajuste deal_commission_pct; si no existe, la comisión general ({st.commission_pct}%).</p>
          </Sec>
          <Sec
            title={status === 'pending' ? 'Por aprobar' : status === 'approved' ? 'Aprobadas' : 'Todas'}
            right={
              <span className="row gap-8">
                <Link href="/admin/ofertas">Por aprobar</Link>
                <Link href="/admin/ofertas?ver=aprobadas">Aprobadas</Link>
                <Link href="/admin/ofertas?ver=todas">Todas</Link>
              </span>
            }
            last
          >
            {deals.length === 0 && <p className="st-empty">No hay ofertas aquí.</p>}
            <SmartList>
              {deals.map((d) => {
                const m = dealMoney(vouchers.filter((v) => v.deal_id === d.id), pct);
                return (
                  <div key={d.id} className="drow">
                    <div className="top">
                      <span className="t">{d.title}</span>
                      <Chip status={d.status === 'paused' ? 'cancelled' : d.status} label={d.status === 'paused' ? 'Pausada' : undefined} />
                    </div>
                    <span className="m">
                      <Link href={`/negocio/${d.listing_id}`}>{d.listings?.name}</Link> · {money(d.price)}
                      {d.value ? ` (valor ${money(d.value)})` : ''} · se vende hasta {new Date(d.ends_at).toLocaleString('es-PR', { timeZone: 'America/Puerto_Rico', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                      {d.redeem_until ? ` · se usa hasta ${d.redeem_until}` : ''}
                    </span>
                    {d.description && <div className="info">{d.description}</div>}
                    {d.terms && <span className="m">Condiciones: {d.terms}</span>}
                    <span className="m" style={{ fontWeight: 700 }}>
                      {m.sold}
                      {d.quantity ? `/${d.quantity}` : ''} vendidas · {money(m.gross)} · comisión {money(m.fee)}
                    </span>
                    <div className="acts">
                      {d.status !== 'approved' && <ActBtn action={dealAdminAction} fields={{ id: d.id, action: 'approve' }} label="Aprobar" kind="green" />}
                      {d.status === 'pending' && <ActBtn action={dealAdminAction} fields={{ id: d.id, action: 'reject' }} label="Rechazar" kind="ghost" />}
                      {d.status === 'approved' && <ActBtn action={dealAdminAction} fields={{ id: d.id, action: 'pause' }} label="Pausar" kind="ghost" />}
                    </div>
                  </div>
                );
              })}
            </SmartList>
          </Sec>
        </>
      )}
      </ZohoFrame>
      <PanelShortcuts base="/admin" tab="ofertas" tabs={ADMIN_V3_TABS} />
    </>
  );
}
