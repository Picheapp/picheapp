import Link from 'next/link';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { Chip } from '@/components/Dash';
import { db, fdate, money, requireSession } from '@/lib/auth';
import { getDeal, syncVoucher, type Voucher } from '@/lib/deals';
import { POINTS_COUPON } from '@/lib/offers';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mi oferta — Pichea' };

export default async function MiOferta({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const se = await requireSession(`/mi-oferta/${code}`);
  const c = db();
  if (!c) notFound();
  const { data } = await c.from('deal_vouchers').select('*').eq('code', code.toUpperCase()).maybeSingle();
  if (!data) notFound();
  const v = await syncVoucher(data as Voucher);
  const d = await getDeal(v.deal_id);
  if (!d || (v.user_id !== se.user.id && d.owner_id !== se.user.id && !se.isAdmin)) notFound();
  const expired = d.redeem_until ? new Date(`${d.redeem_until}T23:59:59-04:00`).getTime() < Date.now() : false;
  const qr = `https://api.qrserver.com/v1/create-qr-code/?size=440x440&margin=8&data=${encodeURIComponent(`PICHEA:${v.code}`)}`;
  const label = v.status === 'redeemed' ? `Usada ${fdate(v.redeemed_at)}` : v.status === 'paid' ? (expired ? 'Expiró' : 'Pagada · lista para usar') : v.status === 'pending' ? 'Pago pendiente' : 'Cancelada';
  return (
    <>
      <TopBar title="Mi oferta" back="/ofertas" />
      <section className="section" style={{ paddingBottom: 28 }}>
        <div className="ticket">
          <span className="kind">Oferta Pichea</span>
          <h2 style={{ margin: 0, fontSize: 21 }}>{d.title}</h2>
          <span className="meta">
            <Link href={`/negocio/${d.listing_id}`}>{d.listings?.name}</Link> · {v.qty} × {money(d.price)}
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt={`Código QR ${v.code}`} style={v.status !== 'paid' || expired ? { opacity: 0.25 } : undefined} />
          <span className="code">{v.code}</span>
          <div className="row gap-8">
            <Chip status={v.status === 'paid' && !expired ? 'active' : v.status === 'redeemed' ? 'used' : v.status === 'pending' ? 'pending' : 'cancelled'} label={label} />
          </div>
          {d.redeem_until && <p className="sub">Úsala en el negocio hasta el {fdate(d.redeem_until, { day: 'numeric', month: 'long', year: 'numeric' })}.</p>}
          {d.terms && <p className="sub">Condiciones: {d.terms}</p>}
          {v.status === 'paid' && !expired && <p className="sub">Enséñale este QR al negocio. Al usarla ganas {POINTS_COUPON} puntos Pichea.</p>}
          {v.status === 'pending' && <p className="sub">Si ya pagaste, espera un minuto y recarga la página.</p>}
        </div>
      </section>
    </>
  );
}
