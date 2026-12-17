import { merchantDestination } from '@/lib/stripe';
import { saleBreakdown } from '@/lib/serviceFee';
import { payBooking } from '@/app/actions/bookingPayment';
import PrintPass from '@/components/PrintPass';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { Chip } from '@/components/Dash';
import { db, fdate, money, requireSession } from '@/lib/auth';
import { fmtSlot } from '@/lib/booking';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mi reserva — Pichea' };

export default async function Reserva({ params, searchParams }: { searchParams: Promise<{error?:string}>; params: Promise<{ code: string }> }) {
  const { code } = await params;
  const se = await requireSession(`/reserva/${code}`);
  const c = db();
  if (!c) notFound();
  const { data: b } = await c.from('bookings').select('*,listings(name,owner_id,address)').eq('code', code.toUpperCase()).maybeSingle();
  const l = (b as unknown as { listings: { name: string; owner_id: string; address: string } | null } | null)?.listings;
  if (!b || (b.user_id !== se.user.id && l?.owner_id !== se.user.id && !se.isAdmin)) notFound();
  const query = await searchParams;
  const charge = process.env.STRIPE_BOOKINGS_ENABLED === 'true' && b.user_id === se.user.id && b.status === 'confirmed' && !b.paid && !b.checked_in && Number(b.amount)>0 && merchantDestination(l?.owner_id) ? saleBreakdown(Number(b.amount)) : null;
  const qr = `https://api.qrserver.com/v1/create-qr-code/?size=440x440&margin=8&data=${encodeURIComponent(`PICHEA:${b.code}`)}`;
  return (
    <>
      <TopBar title="Mi reserva" back="/perfil?tab=reservas" />
      <section className="section" style={{ paddingBottom: 28 }}>
        <div className="ticket">
          <span className="kind">Reserva Pichea</span>
          <h2 style={{ margin: 0, fontSize: 20 }}>{l?.name}</h2>
          <span className="meta" style={{ textTransform: 'capitalize' }}>
            {fdate(b.date, { weekday: 'long', day: 'numeric', month: 'long' })}
            {b.time ? ` · ${fmtSlot(b.time)}` : ''}
            {b.nights ? ` · ${b.nights} noche(s)` : ''}
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt={`Código QR ${b.code}`} />
          <span className="code">{b.code}</span>
          <div className="row gap-8">
            <Chip status={b.checked_in ? 'used' : b.status} label={b.checked_in ? 'Check-in hecho' : undefined} />
            <span className="sub">
              {b.guests} persona(s){b.amount ? ` · ${money(b.amount)}` : ''}
            </span>
          </div>
          {l?.address && <p className="sub">{l.address}</p>}
          <p className="sub">Muestra este código al llegar.</p>
        </div>
        {b.paid && <p className="info">Reserva pagada</p>}
        {query.error === 'pago' && <p role="alert">No se pudo abrir el pago. Inténtalo de nuevo.</p>}
        {charge && <form action={payBooking} className="panel">
          <input type="hidden" name="code" value={b.code}/>
          <p>Reserva {money(Number(b.amount))} · Servicio Pichea (10 %) {money(charge.fee/100)}</p>
          <button className="cta" type="submit">Pagar {money(charge.total)}</button>
        </form>}
        <PrintPass />
      </section>
    </>
  );
}
