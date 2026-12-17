'use client';

import { useEffect, useMemo, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { createBooking } from '@/app/actions';
import { fmtSlot, makeSlots, rangePrice, slotInHours, type BookingMode } from '@/lib/booking';
import { weekLines, type Week } from '@/lib/hours';

const DOW = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

type Props = {
  listing: {
    id: string;
    about: string;
    address: string;
    bg: string;
    bookable: boolean;
    hours?: string | null;
    week?: Week | null;
    website?: string | null;
    rules?: { guests?:number; minimum?:number; fee?:number; instant?:boolean };
    mode?: BookingMode;
    slotMinutes?: number;
    openHour?: number;
    closeHour?: number;
    priceDay?: number | null;
    priceWeekend?: number | null;
    priceFrom?: number | null;
    extras?: { name: string; price: number }[];
    weekHours?: ([string, string] | null)[] | null;
    resources?: { id: string; name: string; kind: string }[];
  };
  /** días ocupados (confirmados) */
  busy?: string[];
  /** horas tomadas por fecha */
  taken?: Record<string, string[]>;
};
type Day = { dow: string; num: number; iso: string; label: string };

function makeDays(): Day[] {
  const out: Day[] = [];
  const now = new Date();
  for (let i = 0; i < 30; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    out.push({
      dow: i === 0 ? 'Hoy' : DOW[d.getDay()],
      num: d.getDate(),
      iso,
      label: d.toLocaleDateString('es-PR', { weekday: 'long', day: 'numeric', month: 'long' }),
    });
  }
  return out;
}

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="cta navy" type="submit" disabled={pending} style={{ height: 50, fontSize: 15 }}>
      {pending ? 'Enviando…' : label}
    </button>
  );
}

const money = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: n % 1 ? 2 : 0 });

export default function BusinessTabs({ listing, busy: busyIn = [], taken = {} }: Props) {
  const mode: BookingMode = listing.mode || 'day';
  const tabs = listing.bookable ? ['Reservar', 'Info'] : ['Info'];
  const [tab, setTab] = useState(tabs[0]);
  const [days, setDays] = useState<Day[]>([]);
  const busy = useMemo(() => {
    const wk = listing.weekHours;
    const closed = wk ? wk.map((d, i) => (d ? -1 : i)).filter((i) => i >= 0) : [];
    if (!closed.length) return busyIn;
    const extra = makeDays().filter((d) => closed.includes(new Date(`${d.iso}T12:00:00`).getDay())).map((d) => d.iso);
    return [...busyIn, ...extra];
  }, [busyIn, listing.weekHours]);
  const [day, setDay] = useState(0);
  const [time, setTime] = useState('');
  const minimum = listing.rules?.minimum || 1;
  const guests = listing.rules?.guests || 50;
  const fee = listing.rules?.fee || 0;
  const [nights, setNights] = useState(minimum);
  const [picked, setPicked] = useState<number[]>([]);
  const extras = listing.extras || [];
  const extrasTotal = picked.reduce((n, i) => n + Number(extras[i]?.price || 0), 0);

  useEffect(() => {
    const d = makeDays();
    setDays(d);
    const free = d.findIndex((x) => !busy.includes(x.iso));
    setDay(free < 0 ? 0 : free);
  }, [busy]);

  const slots = useMemo(() => makeSlots(listing.openHour ?? 9, listing.closeHour ?? 18, listing.slotMinutes ?? 60), [listing.openHour, listing.closeHour, listing.slotMinutes]);
  const iso = days[day]?.iso || '';
  const dow = iso ? new Date(`${iso}T12:00:00`).getDay() : -1;
  const takenToday = [
    ...(taken[iso] || []),
    ...(listing.weekHours && dow >= 0 ? slots.filter((s) => !slotInHours(listing.weekHours![dow], s, listing.slotMinutes ?? 60)) : []),
  ];
  useEffect(() => setTime(''), [iso]);

  // en modo rango, no permitir que las noches choquen con un día ocupado
  const maxNights = useMemo(() => {
    if (mode !== 'range') return 30;
    let n = 0;
    for (let i = day; i < days.length && n < 30; i++) {
      if (i > day && busy.includes(days[i].iso)) break;
      n++;
    }
    return Math.max(1, n);
  }, [mode, day, days, busy]);
  useEffect(() => setNights((n) => Math.max(minimum, Math.min(n, maxNights))), [maxNights,minimum]);

  const base =
    mode === 'range' ? (iso ? rangePrice(iso, nights, listing.priceDay ?? null, listing.priceWeekend ?? null) : null) : listing.priceFrom ?? null;
  const estimate = base || extrasTotal || fee ? (base || 0) + extrasTotal + fee : null;

  const label =
    !days[day]
      ? 'Reservar'
      : mode === 'slot'
        ? time
          ? `Reservar ${days[day].label}, ${fmtSlot(time)}`
          : 'Escoge una hora'
        : mode === 'range'
          ? `Reservar ${nights} ${nights === 1 ? 'noche' : 'noches'}${estimate ? ` · ${money(estimate)}` : ''}`
          : `Reservar para el ${days[day].label}`;

  return (
    <>
      <div className="utabs" role="tablist">
        {tabs.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'Reservar' && (
        <form id="reservar" action={createBooking} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input type="hidden" name="listing_id" value={listing.id} />
          <input type="hidden" name="date" value={iso} />
          {mode === 'slot' && <input type="hidden" name="time" value={time} />}
          <span style={{ fontSize: 15, fontWeight: 800 }}>{mode === 'range' ? 'Fecha de llegada / recogido' : 'Escoge tu fecha'}</span>
          <div className="hscroll" style={{ gap: 8 }}>
            {days.map((d, i) => {
              const off = busy.includes(d.iso);
              return (
                <button
                  type="button"
                  key={d.iso}
                  className={`day${day === i ? ' on' : ''}`}
                  style={{ width: 62, opacity: off ? 0.35 : 1, textDecoration: off ? 'line-through' : undefined }}
                  disabled={off}
                  title={off ? 'No disponible' : undefined}
                  onClick={() => setDay(i)}
                >
                  <small>{d.dow}</small>
                  <strong>{d.num}</strong>
                </button>
              );
            })}
          </div>

          {mode === 'slot' && (
            <>
              <span style={{ fontSize: 15, fontWeight: 800 }}>Hora</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 8 }}>
                {slots.map((s) => {
                  const off = takenToday.includes(s);
                  return (
                    <button
                      type="button"
                      key={s}
                      disabled={off}
                      onClick={() => setTime(s)}
                      className={`pill-btn${time === s ? ' on' : ''}`}
                      style={{ height: 40, opacity: off ? 0.35 : 1, textDecoration: off ? 'line-through' : undefined, padding: 0 }}
                    >
                      {fmtSlot(s)}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <div className="row gap-8">
            {mode === 'range' ? (
              <div className="field" style={{ width: 120 }}>
                <label htmlFor="nights">Noches / días</label>
                <input id="nights" name="nights" type="number" min={minimum} max={maxNights} value={nights} onChange={(e) => setNights(Math.max(1, Math.min(maxNights, Number(e.target.value) || 1)))} />
              </div>
            ) : null}
            <div className="field" style={{ width: mode === 'range' ? 100 : 110 }}>
              <label htmlFor="guests">Personas</label>
              <input id="guests" name="guests" type="number" min={1} max={guests} defaultValue={Math.min(2,guests)} />
            </div>
            {listing.resources && listing.resources.length > 0 && (
              <div className="field" style={{ flex: 1 }}>
                <label htmlFor="resource_id">Con</label>
                <select id="resource_id" name="resource_id" defaultValue="">
                  <option value="">Cualquiera</option>
                  {listing.resources.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="coupon">Cupón</label>
              <input id="coupon" name="coupon" placeholder="Opcional" maxLength={30} style={{ textTransform: 'uppercase' }} />
            </div>
          </div>
          {mode === 'range' && minimum > 1 && <span className="sub">Mínimo de {minimum} noches{maxNights < minimum ? ' · Elige otra fecha de llegada' : ''}</span>}
          {fee > 0 && <span className="sub">Cargo obligatorio incluido en el estimado · {money(fee)}</span>}
          {listing.rules?.instant && <span className="sub">Confirmación automática según disponibilidad</span>}
          {extras.length > 0 && (
            <div className="panel" style={{ gap: 8, padding: 14 }}>
              <span style={{ fontSize: 14, fontWeight: 800 }}>Extras</span>
              {extras.map((x, i) => (
                <label key={i} className="row between" style={{ fontSize: 14, fontWeight: 600 }}>
                  <span className="row gap-8">
                    <input
                      type="checkbox"
                      name={`extra_${i}`}
                      checked={picked.includes(i)}
                      onChange={(e) => setPicked((p) => (e.target.checked ? [...p, i] : p.filter((n) => n !== i)))}
                      style={{ width: 18, height: 18 }}
                    />
                    {x.name}
                  </span>
                  <span>+{money(Number(x.price))}</span>
                </label>
              ))}
            </div>
          )}
          <div className="field">
            <label htmlFor="note">Nota (opcional)</label>
            <input id="note" name="note" placeholder={mode === 'slot' ? 'Servicio que necesitas…' : 'Detalles…'} maxLength={500} />
          </div>
          {estimate ? (
            <div className="info" style={{ fontWeight: 700 }}>
              {mode === 'range'
                ? `Estimado: ${money(estimate)} (${nights} × ${money(listing.priceDay || 0)}${listing.priceWeekend ? `, vie/sáb ${money(listing.priceWeekend)}` : ''}${extrasTotal ? ` + extras ${money(extrasTotal)}` : ''})`
                : `${base ? 'Desde' : 'Extras:'} ${money(estimate)}`}
              . Pagas directo al negocio al confirmar.
            </div>
          ) : null}
          <Submit label={label} />
          <span className="sub" style={{ textAlign: 'center' }}>
            Recibes un código QR para el check-in.
          </span>
        </form>
      )}

      {tab === 'Info' && (
        <div id={listing.bookable ? undefined : 'reservar'} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="info">{listing.about || 'Este negocio todavía no ha añadido su descripción.'}</div>
          {listing.week ? (
            <div className="info hours-box">
              <strong>Horario</strong>
              <ul className="hours-list">
                {weekLines(listing.week).map((d) => (
                  <li key={d.day} className={d.today ? 'today' : undefined}>
                    <span>{d.day}</span>
                    <span>{d.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : listing.hours ? (
            <div className="info" style={{ whiteSpace: 'pre-line' }}>
              <strong>Horario</strong>
              <br />
              {listing.hours}
            </div>
          ) : null}
          {listing.website && (
            <a className="info" href={listing.website.startsWith('http') ? listing.website : `https://${listing.website}`} target="_blank" rel="noopener" style={{ fontWeight: 700, color: '#2b2b2b' }}>
              Sitio web ↗
            </a>
          )}
          {listing.address && (
            <div className="info">
              <strong>Dirección</strong>
              <br />
              {listing.address}
            </div>
          )}
        </div>
      )}
    </>
  );
}
