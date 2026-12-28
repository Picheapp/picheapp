import Link from 'next/link';
import { ActBtn, Chip, Empty, Kpis, MonthCal, Sec } from '@/components/Dash';
import { setBookingStatus } from '@/app/actions';
import { fdate, money } from '@/lib/auth';
import { fmtSlot } from '@/lib/booking';
import { prDate } from '@/lib/community-rules';
import { icalToken } from '@/lib/ical';
import { siteUrl } from '@/lib/stripe';
import Fold from './Fold';
import SmartList from './SmartList';

type Booking = { id: string; date: string; guests: number; note: string | null; status: string; user_email: string | null; listing_id: string; time: string | null; nights: number | null; end_date: string | null; amount: number | null; code: string | null; coupon: string | null; checked_in: boolean };
type Shop = { id: string; name: string; bookable: boolean };
const WHEN = [['proximas', 'Próximas'], ['hoy', 'Hoy'], ['pasadas', 'Pasadas'], ['todas', 'Todas']] as const;

/** Reservas del negocio: números clave, filtro por fecha y negocio, y la lista con sus acciones. */
export default function ReservasBoard({ bookings, listings, cuando, negocio }: { bookings: Booking[]; listings: Shop[]; cuando?: string; negocio?: string }) {
  const today = prDate();
  const week = new Date(Date.parse(today + 'T12:00:00Z') + 7 * 864e5).toISOString().slice(0, 10);
  const shop = listings.find((l) => l.id === negocio)?.id;
  const mine = shop ? bookings.filter((b) => b.listing_id === shop) : bookings;
  const live = mine.filter((b) => b.status !== 'cancelled');
  const pending = mine.filter((b) => b.status === 'pending');
  const when = WHEN.find(([k]) => k === cuando)?.[0] ?? 'proximas';
  // Una estadía en curso cuenta como de hoy hasta el día que sale.
  const lastDay = (b: Booking) => b.end_date && b.end_date > b.date ? b.end_date : b.date;
  const inWhen = (b: Booking, w: string) => w === 'todas' || (w === 'hoy' ? b.date <= today && lastDay(b) >= today : w === 'pasadas' ? lastDay(b) < today : lastDay(b) >= today);
  const shown = mine.filter((b) => inWhen(b, when)).sort((a, b) => Number(b.status === 'pending') - Number(a.status === 'pending') || (when === 'pasadas' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)) || (a.time || '').localeCompare(b.time || ''));
  const nameOf = (id: string) => listings.find((l) => l.id === id)?.name || id;
  const href = (w: string, id = shop) => '/panel?' + new URLSearchParams({ tab: 'reservas', cuando: w, ...(id ? { negocio: id } : {}) }).toString();
  const bookable = listings.filter((l) => l.bookable);
  return (
    <>
      <Sec>
        <Kpis items={[
          { label: 'Por confirmar', value: pending.length, color: pending.length ? '#F52235' : undefined },
          { label: 'Hoy', value: live.filter((b) => inWhen(b, 'hoy')).length },
          { label: 'Próximos 7 días', value: live.filter((b) => b.date > today && b.date <= week).length },
          { label: 'Valor confirmado por venir', value: money(mine.filter((b) => b.status === 'confirmed' && b.date >= today).reduce((n, b) => n + Number(b.amount || 0), 0)) },
        ]} />
      </Sec>
      <div className="zp-tools">
        <nav className="zp-seg" aria-label="Filtrar por fecha">
          {WHEN.map(([k, label]) => <Link key={k} href={href(k)} scroll={false} aria-current={when === k ? 'page' : undefined}>{label} <em>{mine.filter((b) => inWhen(b, k)).length}</em></Link>)}
        </nav>
        {listings.length > 1 && (
          <form action="/panel" method="get" className="zp-pick">
            <input type="hidden" name="tab" value="reservas" /><input type="hidden" name="cuando" value={when} />
            <select name="negocio" defaultValue={shop || ''} aria-label="Negocio"><option value="">Todos los negocios</option>{listings.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
            <button className="btn-s ghost" type="submit">Ver</button>
          </form>
        )}
        <Link href="/panel/checkin" className="zp-go">Escanear / check-in</Link>
      </div>
      <Sec title={when === 'hoy' ? 'Reservas de hoy' : when === 'pasadas' ? 'Reservas pasadas' : when === 'todas' ? 'Todas las reservas' : 'Próximas reservas'}>
        {!bookings.length ? (
          <Empty>Cuando un cliente reserve, aparecerá aquí para que la confirmes. Activa “Acepta reservas” en tu negocio.</Empty>
        ) : !shown.length ? (
          <Empty>No hay reservas en este filtro.</Empty>
        ) : (
          <SmartList placeholder="Buscar por cliente, código o negocio">
            {shown.map((b) => (
              <div key={b.id} className="drow">
                <div className="top">
                  <span className="t">
                    {fdate(b.date, { weekday: 'short', day: 'numeric', month: 'short' })}
                    {b.time ? ` · ${fmtSlot(b.time)}` : ''}
                    {b.nights ? ` → ${fdate(b.end_date, { day: 'numeric', month: 'short' })} (${b.nights}n)` : ''}
                  </span>
                  <Chip status={b.status} />
                </div>
                <span className="m">
                  {nameOf(b.listing_id)} · {b.guests} persona(s){b.user_email ? ` · ${b.user_email}` : ''}
                </span>
                {(b.amount || b.coupon || b.code || b.checked_in) && (
                  <span className="m zp-strong">
                    {[b.amount ? money(b.amount) : '', b.coupon ? `cupón ${b.coupon}` : '', b.code ? `código ${b.code}` : '', b.checked_in ? 'llegó' : ''].filter(Boolean).join(' · ')}
                  </span>
                )}
                {b.note && <div className="info">{b.note}</div>}
                {b.status === 'pending' && (
                  <div className="acts">
                    <ActBtn action={setBookingStatus} fields={{ id: b.id, status: 'confirmed' }} label="Confirmar" kind="green" />
                    <ActBtn action={setBookingStatus} fields={{ id: b.id, status: 'cancelled' }} label="Rechazar" kind="ghost" />
                  </div>
                )}
                {b.status === 'confirmed' && (
                  <div className="acts">
                    <ActBtn action={setBookingStatus} fields={{ id: b.id, status: 'cancelled' }} label="Cancelar" kind="ghost" />
                  </div>
                )}
              </div>
            ))}
          </SmartList>
        )}
      </Sec>
      <Sec title="Calendario del mes" last>
        <MonthCal busy={[...new Set(mine.filter((b) => b.status === 'confirmed').map((b) => b.date))]} pending={[...new Set(pending.map((b) => b.date))]} />
      </Sec>
      {bookable.length > 0 && (
        <Fold label="Sincronizar con otros calendarios" hint="Airbnb, Booking o Google Calendar (iCal)">
          {bookable.map((l) => (
            <div key={l.id} className="info" style={{ fontSize: 13, wordBreak: 'break-all' }}>
              <b>{l.name}</b><br />{`${siteUrl()}/api/ical/${l.id}?k=${icalToken(l.id)}`}
            </div>
          ))}
        </Fold>
      )}
    </>
  );
}
