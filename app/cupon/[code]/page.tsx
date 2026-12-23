import Link from 'next/link';
import QRCode from 'qrcode';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { Chip } from '@/components/Dash';
import { db, fdate, requireSession } from '@/lib/auth';
import { POINTS_COUPON } from '@/lib/offers';
import { isVoucherExpired, prOfferDeadline } from '@/lib/browse-offers';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mi cupón — Pichea' };

export default async function Cupon({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const se = await requireSession(`/cupon/${code}`);
  const c = db();
  if (!c) notFound();
  const { data: cl } = await c.from('coupon_claims').select('code,user_id,redeemed_at,listing_id,coupons(percent,title,expires),listings(name,owner_id)').eq('code', code.toUpperCase()).maybeSingle();
  const x = cl as unknown as { code: string; user_id: string; redeemed_at: string | null; listing_id: string; coupons: { percent: number; title: string | null; expires: string | null } | null; listings: { name: string; owner_id: string | null } | null } | null;
  if (!x || (x.user_id !== se.user.id && x.listings?.owner_id !== se.user.id && !se.isAdmin)) notFound();
  const expired = isVoucherExpired(x.coupons?.expires);
  const active = Boolean(x.coupons && !x.redeemed_at && !expired);
  const qr = active ? await QRCode.toDataURL('PICHEA:' + x.code, { width: 440, margin: 3 }).catch(() => null) : null;
  return (
    <>
      <TopBar title="Mi cupón" back="/ofertas" />
      <section className="section" style={{ paddingBottom: 28 }}>
        <div className="ticket">
          <span className="kind">Cupón Pichea</span>
          <h2 style={{ margin: 0, fontSize: 22 }}>{x.coupons?.title || `${x.coupons?.percent ?? ''}% de descuento`}</h2>
          <span className="meta">
            <Link href={`/negocio/${x.listing_id}`}>{x.listings?.name}</Link>
            {x.coupons?.expires ? ` · válido hasta ${prOfferDeadline(x.coupons.expires)}` : ''}
          </span>
          {qr && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} width={440} height={440} alt="Código QR para canjear este cupón" />
          )}
          {active && <span className="code">{x.code}</span>}
          <div className="row gap-8">
            <Chip status={x.redeemed_at ? 'used' : active ? 'active' : 'cancelled'} label={x.redeemed_at ? `Usado ${fdate(x.redeemed_at)}` : active ? 'Listo para usar' : expired ? 'Vencido' : 'No disponible'} />
          </div>
          {(x.redeemed_at || active) && <p className="sub">{x.redeemed_at ? `Ganaste ${POINTS_COUPON} puntos Pichea con este cupón.` : `Enséñale el QR o el código al negocio. Cuando lo escaneen, ganas ${POINTS_COUPON} puntos Pichea.`}</p>}
        </div>
      </section>
    </>
  );
}
