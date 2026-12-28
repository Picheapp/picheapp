import SmartList from '@/components/panel/SmartList';
import Fold from '@/components/panel/Fold';
import Link from 'next/link';
import { ActBtn, Chip, Empty, Notice, Sec } from '@/components/Dash';
import { BigStats } from '@/components/Charts';
import { db, getSettings, money, requireSession } from '@/lib/auth';
import { myListings } from '@/lib/panel';
import { dealMoney, isLive, listDeals, type Voucher } from '@/lib/deals';
import { createDeal, dealOwnerAction } from '@/app/actions/deals';
import PanelShell, { ListingSelect } from '../PanelShell';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ofertas pagadas — Pichea' };

const ERR: Record<string, string> = {
  negocio: 'Ese negocio no es tuyo.',
  datos: 'Falta el título o el precio.',
  valor: 'El valor normal tiene que ser mayor que el precio de la oferta.',
  fecha: 'La oferta tiene que estar a la venta por lo menos una hora más.',
  canje: 'La fecha para usarla no puede ser antes de que se acabe la venta.',
  vendida: 'No puedes borrar una oferta que ya vendió. Puedes pausarla.',
};

export default async function PanelOfertas({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const se = await requireSession('/panel/ofertas');
  const listings = await myListings(se);
  const ids = listings.map((l) => l.id);
  const [{ deals, ready }, st] = await Promise.all([listDeals({ ids }), getSettings()]);
  const pct = Number(st.deal_commission_pct ?? st.commission_pct) || 10;
  const c = db();
  let vouchers: (Pick<Voucher, 'deal_id' | 'status' | 'amount' | 'qty'>)[] = [];
  if (c && deals.length) {
    const { data } = await c.from('deal_vouchers').select('deal_id,status,amount,qty').in('deal_id', deals.map((d) => d.id));
    vouchers = (data as typeof vouchers) || [];
  }
  const total = dealMoney(vouchers, pct);
  const soon = new Date(Date.now() + 7 * 864e5);
  const iso = (d: Date) => new Date(d.getTime() - 4 * 3600e3).toISOString().slice(0, 16);

  return (
    <PanelShell se={se} tab="ofertas" subtitle="Vende ofertas: el cliente paga en Pichea y la usa con un QR" ok={sp.ok === 'nueva' ? 'Oferta enviada. La revisamos y sale a la venta cuando la aprobemos.' : sp.ok ? 'Cambios guardados.' : null} error={sp.error ? ERR[sp.error] || sp.error : null} empty={listings.length === 0}>
      {!ready ? (
        <Sec last>
          <Empty>Las ofertas pagadas se activan pronto. Mientras tanto puedes crear cupones gratis en la pestaña Cupones.</Empty>
        </Sec>
      ) : (
        <>
          <Sec>
            <BigStats
              items={[
                { label: 'Ofertas vendidas', value: total.sold.toLocaleString('es-PR'), hint: `${total.redeemed} ya usadas` },
                { label: 'Ventas', value: money(total.gross) },
                { label: `Comisión Pichea (${pct}%)`, value: money(total.fee) },
                { label: 'Tu ganancia', value: money(total.net), good: true },
              ]}
            />
          </Sec>

          <Fold label="Crear oferta" hint="El cliente paga en Pichea y la usa con un QR" open={!deals.length || Boolean(sp.error)}>
            <form action={createDeal} className="form panel" encType="multipart/form-data">
              <ListingSelect listings={listings} />
              <div className="field">
                <label htmlFor="title">Título</label>
                <input id="title" name="title" required maxLength={100} placeholder="Ej: Mofongo + bebida para 2" />
              </div>
              <div className="row gap-8">
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="price">Precio de la oferta ($)</label>
                  <input id="price" name="price" required inputMode="decimal" placeholder="25" />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="value">Valor normal ($)</label>
                  <input id="value" name="value" inputMode="decimal" placeholder="40" />
                </div>
              </div>
              <div className="field">
                <label htmlFor="description">Qué incluye</label>
                <textarea id="description" name="description" rows={3} maxLength={1200} />
              </div>
              <div className="row gap-8">
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="ends">Se vende hasta</label>
                  <input id="ends" name="ends" type="datetime-local" required defaultValue={iso(soon)} />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="redeem_until">El cliente la usa hasta</label>
                  <input id="redeem_until" name="redeem_until" type="date" />
                </div>
              </div>
              <div className="row gap-8">
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="quantity">Cantidad disponible</label>
                  <input id="quantity" name="quantity" type="number" min={1} placeholder="Sin límite" />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="max_per_user">Máximo por persona</label>
                  <input id="max_per_user" name="max_per_user" type="number" min={1} max={20} defaultValue={5} />
                </div>
              </div>
              <div className="field">
                <label htmlFor="terms">Condiciones (opcional)</label>
                <input id="terms" name="terms" maxLength={800} placeholder="Ej: de lunes a jueves, no aplica con otras ofertas" />
              </div>
              <div className="field">
                <label htmlFor="foto">Foto (opcional)</label>
                <input id="foto" name="foto" type="file" accept="image/*" />
              </div>
              <button className="cta grad" type="submit" style={{ height: 50, fontSize: 15 }}>
                Enviar oferta para aprobación
              </button>
              <p className="st-note">Pichea cobra al cliente con tarjeta y se queda con el {pct}% de cada venta. El cliente recibe un QR y tú lo escaneas en Check-in.</p>
            </form>
          </Fold>

          <Sec title="Mis ofertas" right={<Link href="/panel/checkin">Check-in</Link>} last>
            {deals.length === 0 && <p className="st-empty">Todavía no has creado ofertas.</p>}
            <SmartList>
              {deals.map((d) => {
                const m = dealMoney(vouchers.filter((v) => v.deal_id === d.id), pct);
                const expired = new Date(d.ends_at).getTime() < Date.now();
                return (
                  <div key={d.id} className="drow">
                    <div className="top">
                      <span className="t">{d.title}</span>
                      <Chip status={expired ? 'ended' : d.status === 'approved' && isLive(d) ? 'active' : d.status === 'approved' ? 'ended' : d.status} label={expired ? 'Terminó' : d.status === 'paused' ? 'Pausada' : undefined} />
                    </div>
                    <span className="m">
                      {d.listings?.name} · {money(d.price)}
                      {d.value ? ` (antes ${money(d.value)})` : ''} · hasta {new Date(d.ends_at).toLocaleString('es-PR', { timeZone: 'America/Puerto_Rico', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                    </span>
                    <span className="m" style={{ fontWeight: 700 }}>
                      {m.sold}
                      {d.quantity ? `/${d.quantity}` : ''} vendidas · {m.redeemed} usadas · {money(m.net)} para ti
                    </span>
                    <div className="acts">
                      {d.status === 'approved' && !expired && (
                        <Link href={`/ofertas/${d.id}`} className="btn-s ghost">
                          Ver
                        </Link>
                      )}
                      {d.status === 'approved' && <ActBtn action={dealOwnerAction} fields={{ id: d.id, action: 'pause' }} label="Pausar" kind="ghost" />}
                      {d.status === 'paused' && <ActBtn action={dealOwnerAction} fields={{ id: d.id, action: 'resume' }} label="Reanudar" kind="ghost" />}
                      {d.sold === 0 && <ActBtn action={dealOwnerAction} fields={{ id: d.id, action: 'delete' }} label="Borrar" kind="ghost" />}
                    </div>
                  </div>
                );
              })}
            </SmartList>
          </Sec>
        </>
      )}
    </PanelShell>
  );
}
