import Link from 'next/link';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { Notice, Sec } from '@/components/Dash';
import { fdate, money } from '@/lib/auth';
import { getDeal, isLive, left, savePct } from '@/lib/deals';
import { buyDeal } from '@/app/actions/deals';
import '@/components/stats.css';

export const dynamic = 'force-dynamic';

const ERR: Record<string, string> = {
  agotada: 'Esta oferta ya no está a la venta.',
  limite: 'Llegaste al máximo de esta oferta por persona.',
  pagos: 'Los pagos en línea no están disponibles ahora mismo.',
  pago: 'No se pudo empezar el pago. Intenta otra vez.',
};

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const d = await getDeal((await params).id);
  return { title: d ? `${d.title} — Ofertas Pichea` : 'Ofertas — Pichea' };
}

export default async function OfertaDetalle({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const d = await getDeal(id);
  if (!d || (d.status !== 'approved' && d.status !== 'paused')) notFound();
  const live = isLive(d);
  const pct = savePct(d);
  const rest = left(d);
  const img = d.photo_url || d.listings?.photo_url;
  const max = Math.min(d.max_per_user, rest ?? d.max_per_user);
  return (
    <>
      <TopBar title="Oferta" back="/ofertas" />
      {sp.error && <Notice kind="err">{ERR[sp.error] || 'No se pudo completar.'}</Notice>}
      <Sec last>
        <div className="deal-ph" style={{ backgroundImage: img ? `url(${img})` : undefined, borderRadius: 20 }}>
          {pct ? <span className="deal-off">-{pct}%</span> : null}
        </div>
        <Link href={`/negocio/${d.listing_id}`} className="deal-biz">
          {d.listings?.name} · {d.listings?.town}
        </Link>
        <h1 style={{ margin: 0, fontSize: 24, lineHeight: 1.2 }}>{d.title}</h1>
        <span className="deal-price" style={{ fontSize: 26 }}>
          {money(d.price)}
          {d.value ? <s>{money(d.value)}</s> : null}
        </span>
        {d.description && <p style={{ margin: 0, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>{d.description}</p>}
        <div className="panel" style={{ gap: 4 }}>
          <span className="sub">
            <b>Se vende hasta:</b> {new Date(d.ends_at).toLocaleString('es-PR', { timeZone: 'America/Puerto_Rico', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}
          </span>
          {d.redeem_until && (
            <span className="sub">
              <b>Úsala hasta:</b> {fdate(d.redeem_until, { day: 'numeric', month: 'long', year: 'numeric' })}
            </span>
          )}
          {rest !== null && (
            <span className="sub">
              <b>Quedan:</b> {rest}
            </span>
          )}
          <span className="sub">
            <b>Máximo por persona:</b> {d.max_per_user}
          </span>
          {d.terms && (
            <span className="sub">
              <b>Condiciones:</b> {d.terms}
            </span>
          )}
        </div>
        {live ? (
          <form action={buyDeal} className="form panel">
            <input type="hidden" name="deal_id" value={d.id} />
            <div className="field">
              <label htmlFor="qty">Cantidad</label>
              <select id="qty" name="qty" defaultValue="1">
                {Array.from({ length: Math.max(1, max) }, (_, i) => i + 1).map((q) => (
                  <option key={q} value={q}>
                    {q} × {money(d.price)} = {money(Number(d.price) * q)}
                  </option>
                ))}
              </select>
            </div>
            <button className="cta grad" type="submit" style={{ height: 52, fontSize: 16 }}>
              Comprar con tarjeta
            </button>
            <p className="st-note">Pagas seguro con Stripe. Después de pagar recibes un QR para enseñarlo en el negocio.</p>
          </form>
        ) : (
          <div className="info">Esta oferta ya no está a la venta.</div>
        )}
      </Sec>
    </>
  );
}
