import { toDataURL } from 'qrcode';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { Chip } from '@/components/Dash';
import { db, fdate, money, requireSession } from '@/lib/auth';
import { fmtSlot } from '@/lib/booking';
import { T } from '@/components/I18n';
import ReservationPassActions from './ReservationPassActions';
import styles from './reservation-pass.module.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mi reserva — Pichea' };

export default async function Reserva({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const se = await requireSession(`/reserva/${code}`);
  const c = db();
  if (!c) notFound();
  const { data: b } = await c.from('bookings').select('*,listings(name,owner_id,address)').eq('code', code.toUpperCase()).maybeSingle();
  const l = (b as unknown as { listings: { name: string; owner_id: string; address: string } | null } | null)?.listings;
  if (!b || (b.user_id !== se.user.id && l?.owner_id !== se.user.id && !se.isAdmin)) notFound();
  const qr = await toDataURL(`PICHEA:${b.code}`, {
    errorCorrectionLevel: 'M',
    margin: 4,
    scale: 18,
    color: { dark: '#14245cff', light: '#ffffffff' },
  });

  return (
    <>
      <TopBar title="Mi reserva" back="/perfil?tab=reservas" />
      <section className={styles.page} aria-labelledby="reservation-pass-title">
        <article className={styles.pass}>
          <header className={styles.header}>
            <div className={styles.headerTop}>
              <span className={styles.brand}>PICHEA PASS</span>
              <Chip status={b.checked_in ? 'used' : b.status} label={b.checked_in ? 'Check-in hecho' : undefined} />
            </div>
            <p className={styles.eyebrow}><T es="Pase de reservación" en="Reservation pass" /></p>
            <h1 id="reservation-pass-title">{l?.name || <T es="Mi reserva" en="My reservation" />}</h1>
          </header>
          <div className={styles.details}>
            <dl>
              <div>
                <dt><T es="Fecha" en="Date" /></dt>
                <dd>{fdate(b.date, { weekday: 'long', day: 'numeric', month: 'long' })}</dd>
              </div>
              {b.time && <div><dt><T es="Hora" en="Time" /></dt><dd>{fmtSlot(b.time)}</dd></div>}
              {b.nights > 0 && <div><dt><T es="Noches" en="Nights" /></dt><dd>{b.nights}</dd></div>}
              <div><dt><T es="Personas" en="Guests" /></dt><dd>{b.guests}</dd></div>
              {b.amount > 0 && <div><dt><T es="Importe de la reserva" en="Reservation amount" /></dt><dd>{money(b.amount)}</dd></div>}
              {l?.address && <div className={styles.address}><dt><T es="Dirección" en="Address" /></dt><dd>{l.address}</dd></div>}
            </dl>
          </div>
          <div className={styles.checkin}>
            <div className={styles.qr}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} width={270} height={270} alt="QR de la reservación / Reservation QR" />
            </div>
            <p className={styles.codeLabel}><T es="Código de confirmación" en="Confirmation code" /></p>
            <code className={styles.code}>{b.code}</code>
            <p className={styles.hint}><T es="Muestra el QR o este código cuando llegues." en="Show the QR or this code on arrival." /></p>
            <ReservationPassActions code={b.code} qr={qr} />
          </div>
        </article>
      </section>
    </>
  );
}

