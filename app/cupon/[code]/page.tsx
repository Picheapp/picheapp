import Link from 'next/link';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { Chip } from '@/components/Dash';
import { db, fdate, requireSession } from '@/lib/auth';
import { POINTS_COUPON } from '@/lib/offers';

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
  const qr = `https://api.qrserver.com/v1/create-qr-code/?size=440x440&margin=8&data=${encodeURIComponent(`PICHEA:${x.code}`)}`;
  return (
    <>
      <TopBar title="Mi cupón" back={`/negocio/${x.listing_id}`} />
      <section className="section" style={{ paddingBottom: 28 }}>
        <div className="ticket">
          <span className="kind">Cupón Pichea</span>
          <h2 style={{ margin: 0, fontSize: 22 }}>{x.coupons?.title || `${x.coupons?.percent ?? ''}% de descuento`}</h2>
          <span className="meta">
            <Link href={`/negocio/${x.listing_id}`}>{x.listings?.name}</Link>
            {x.coupons?.expires ? ` · válido hasta ${fdate(x.coupons.expires, { day: 'numeric', month: 'long' })}` : ''}
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt={`Código QR ${x.code}`} style={x.redeemed_at ? { opacity: 0.25 } : undefined} />
          <span className="code">{x.code}</span>
          <div className="row gap-8">
            <Chip status={x.redeemed_at ? 'used' : 'active'} label={x.redeemed_at ? `Usado ${fdate(x.redeemed_at)}` : 'Listo para usar'} />
          </div>
          <p className="sub">{x.redeemed_at ? `Ganaste ${POINTS_COUPON} puntos Pichea con este cupón.` : `Enséñale este QR al negocio. Cuando lo escaneen, ganas ${POINTS_COUPON} puntos Pichea.`}</p>
        </div>
      </section>
    </>
  );
}
