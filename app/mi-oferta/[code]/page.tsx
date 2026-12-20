import Link from 'next/link';
import QRCode from 'qrcode';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { Chip } from '@/components/Dash';
import { db, fdate, money, requireSession } from '@/lib/auth';
import { getDeal, syncVoucher, type Voucher } from '@/lib/deals';
import { isVoucherExpired, prOfferDeadline } from '@/lib/browse-offers';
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
  const record = data as Voucher;
  const d = await getDeal(record.deal_id);
  if (!d || (record.user_id !== se.user.id && d.owner_id !== se.user.id && !se.isAdmin)) notFound();
  const v = await syncVoucher(record);
  const expired = isVoucherExpired(d.redeem_until);
  const qr = v.status === 'paid' && !expired ? await QRCode.toDataURL('PICHEA:' + v.code, { width: 440, margin: 3 }).catch(() => null) : null;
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
          {qr && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} width={440} height={440} alt="Código QR para canjear esta oferta" />
          )}
          {v.status === 'paid' && !expired && <span className="code">{v.code}</span>}
          <div className="row gap-8">
            <Chip status={v.status === 'paid' && !expired ? 'active' : v.status === 'redeemed' ? 'used' : v.status === 'pending' ? 'pending' : 'cancelled'} label={label} />
          </div>
          {d.redeem_until && <p className="sub">Úsala en el negocio hasta el {prOfferDeadline(d.redeem_until)}.</p>}
          {d.terms && <p className="sub">Condiciones: {d.terms}</p>}
          {v.status === 'paid' && !expired && <p className="sub">Enséñale el QR o el código al negocio. Al usarla ganas {POINTS_COUPON} puntos Pichea.</p>}
          {v.status === 'pending' && <p className="sub">Si ya pagaste, espera un minuto y recarga la página.</p>}
        </div>
      </section>
    </>
  );
}
