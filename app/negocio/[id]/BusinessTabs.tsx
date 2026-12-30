'use client';

import { useEffect, useMemo, useState } from 'react';
import { useFormStatus } from 'react-dom';
import type { businessTopic } from '@/lib/ai-business-booking';
import { createBooking } from '@/app/actions';
import { fmtSlot, makeSlots, rangePrice, slotInHours, type BookingMode } from '@/lib/booking';
import { resourceAvailable } from '@/lib/resource-schedule';
import calendar from './booking-calendar.module.css';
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
    mode?: BookingMode;
    slotMinutes?: number;
    openHour?: number;
    closeHour?: number;
    priceDay?: number | null;
    priceWeekend?: number | null;
    priceFrom?: number | null;
    extras?: { name: string; price: number }[];
    weekHours?: ([string, string] | null)[] | null;
    resources?: { id: string; name: string; kind: string; booking_schedule?: unknown }[];
    bookedSlots?: Record<string, (string|null)[]>;
    services?: { name: string; price: number | null; duration?: string; description?: string }[];
    /** Pichea cobra la reserva con tarjeta (ajuste del admin). */
    onlinePay?: boolean;
  };
  topic?: ReturnType<typeof businessTopic>;
  showDetails?: boolean;
  branded?: boolean;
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
    <button className="cta grad" type="submit" disabled={pending} style={{ height: 50, fontSize: 15, flex: 1 }}>
      {pending ? 'Enviando…' : label}
    </button>
  );
}

const money = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: n % 1 ? 2 : 0 });

export default function BusinessTabs({ listing, topic, busy: busyIn = [], taken = {}, showDetails = true, branded = false }: Props) {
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
  const [datePage, setDatePage] = useState(0);
  const [time, setTime] = useState('');
  const [nights, setNights] = useState(1);
  const [picked, setPicked] = useState<number[]>([]);
  const extras = listing.extras || [];
  const extrasTotal = picked.reduce((n, i) => n + Number(extras[i]?.price || 0), 0);
  const services = (listing.services || []).filter((x) => x && x.name);
  const [svc, setSvc] = useState(-1);
  const [step, setStep] = useState(0);
  const [guests, setGuests] = useState(2);
  const [resId, setResId] = useState('');
  const [note, setNote] = useState('');
  const [coupon, setCoupon] = useState('');
  const [pay, setPay] = useState<'place' | 'card'>('place');
  const [bkErr, setBkErr] = useState('');
  const STEPS = ['Qué', 'Cuándo', 'Tus datos', 'Pagar'];

  useEffect(() => {
    const d = makeDays();
    setDays(d);
    const free = d.findIndex((x) => !busy.includes(x.iso));
    setDay(free < 0 ? 0 : free);
    setDatePage(free < 0 ? 0 : Math.floor(free / 14));
  }, [busy]);

  const slots = useMemo(() => makeSlots(listing.openHour ?? 9, listing.closeHour ?? 18, listing.slotMinutes ?? 60), [listing.openHour, listing.closeHour, listing.slotMinutes]);
  const iso = days[day]?.iso || '';
  const dow = iso ? new Date(`${iso}T12:00:00`).getDay() : -1;
  const unavailable = mode==='slot' && iso && listing.bookedSlots ? slots.filter(s=>{
    const booked=listing.bookedSlots?.[iso+'|'+s] || [];
    const resources=listing.resources||[];
    if(!resources.length) return booked.length>0;
    const free=resources.filter(r=>!booked.includes(r.id)&&resourceAvailable(r.booking_schedule,iso,s,listing.slotMinutes??60));
    return free.length<=booked.filter(r=>r===null).length || (resId && !free.some(r=>r.id===resId));
  }) : taken[iso] || [];
  const takenToday = [
    ...unavailable,
    ...(listing.weekHours && dow >= 0 ? slots.filter((s) => !slotInHours(listing.weekHours![dow], s, listing.slotMinutes ?? 60)) : []),
  ];
  useEffect(() => setTime(''), [iso, resId]);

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
  useEffect(() => setNights((n) => Math.min(n, maxNights)), [maxNights]);

  const svcPrice = svc >= 0 && services[svc]?.price != null ? Number(services[svc].price) : null;
  const base =
    mode === 'range' ? (iso ? rangePrice(iso, nights, listing.priceDay ?? null, listing.priceWeekend ?? null) : null) : svcPrice ?? listing.priceFrom ?? null;
  function next(n: number) {
    setBkErr('');
    if (n > step) {
      if (step === 0 && services.length > 0 && svc < 0) return setBkErr('Escoge un servicio.');
      if (step === 1 && (!iso || busy.includes(iso))) return setBkErr('Escoge una fecha.');
      if (step === 1 && mode === 'slot' && !time) return setBkErr('Escoge una hora.');
    }
    setStep(n);
    document.getElementById('reservar')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  const estimate = base || extrasTotal ? (base || 0) + extrasTotal : null;

  const when = !days[day]
    ? ''
    : mode === 'slot'
      ? `${days[day].label}${time ? `, ${fmtSlot(time)}` : ''}`
      : mode === 'range'
        ? `Desde el ${days[day].label}, ${nights} ${nights === 1 ? 'noche' : 'noches'}`
        : days[day].label;
  const label = pay === 'card' && listing.onlinePay && estimate ? `Pagar ${money(estimate)}` : 'Confirmar reserva';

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
        <form id="reservar" action={createBooking} className="bk">
          {topic && <>
            <input type="hidden" name="ai_topic" value={topic.id} />
            <div className="bk-title">Pichea Marketing · {topic.name}</div>
          </>}
          <input type="hidden" name="listing_id" value={listing.id} />
          {branded && <input type="hidden" name="vista_reserva" value="marca" />}
          <input type="hidden" name="date" value={iso} />
          {mode === 'slot' && <input type="hidden" name="time" value={time} />}
          {mode === 'range' && <input type="hidden" name="nights" value={nights} />}
          <input type="hidden" name="guests" value={guests} />
          <input type="hidden" name="resource_id" value={resId} />
          <input type="hidden" name="note" value={note} />
          <input type="hidden" name="coupon" value={coupon} />
          <input type="hidden" name="pay" value={pay} />
          {svc >= 0 && <input type="hidden" name="service" value={services[svc]?.name || ''} />}
          {picked.map((i) => (
            <input key={i} type="hidden" name={`extra_${i}`} value="on" />
          ))}

          <div className="bk-steps" aria-label="Pasos de la reserva">
            {STEPS.map((x, i) => (
              <button type="button" key={x} className={i === step ? 'on' : i < step ? 'done' : ''} disabled={i > step} onClick={() => i < step && next(i)} aria-current={i === step ? 'step' : undefined}>
                <i>{i < step ? '✓' : i + 1}</i>
                {x}
              </button>
            ))}
          </div>

          {/* Paso 1: qué */}
          <div className="bk-step" hidden={step !== 0}>
            {services.length > 0 && (
              <>
                <span className="bk-title">¿Qué servicio quieres?</span>
                <div className="bk-svcs">
                  {services.map((x, i) => (
                    <button type="button" key={i} className={`bk-svc${svc === i ? ' on' : ''}`} aria-pressed={svc === i} onClick={() => setSvc(i)}>
                      <span>
                        <b>{x.name}</b>
                        {(x.duration || x.description) && <small>{[x.duration, x.description].filter(Boolean).join(' · ')}</small>}
                      </span>
                      <span className="p">{x.price != null ? money(Number(x.price)) : 'Consultar'}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
            <div className="row gap-8">
              <div className="field" style={{ width: 120 }}>
                <label htmlFor="bk_guests">Personas</label>
                <input id="bk_guests" type="number" min={1} max={50} value={guests} onChange={(e) => setGuests(Math.max(1, Math.min(50, Number(e.target.value) || 1)))} />
              </div>
              {listing.resources && listing.resources.length > 0 && (
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="bk_res">Con</label>
                  <select id="bk_res" value={resId} onChange={(e) => setResId(e.target.value)}>
                    <option value="">Cualquiera</option>
                    {listing.resources.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            {extras.length > 0 && (
              <div className="panel" style={{ gap: 8, padding: 14 }}>
                <span style={{ fontSize: 14, fontWeight: 800 }}>Extras</span>
                {extras.map((x, i) => (
                  <label key={i} className="row between" style={{ fontSize: 14, fontWeight: 600 }}>
                    <span className="row gap-8">
                      <input type="checkbox" checked={picked.includes(i)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, i] : p.filter((n) => n !== i)))} style={{ width: 18, height: 18 }} />
                      {x.name}
                    </span>
                    <span>+{money(Number(x.price))}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Paso 2: cuándo */}
          <div className="bk-step" hidden={step !== 1}>
            <span className="bk-title">{mode === 'range' ? '¿Qué día llegas o recoges?' : '¿Qué día?'}</span>
            <div className={calendar.calendar} aria-label="Calendario de fechas">
              <div className={calendar.head}>
                <button type="button" aria-label="Fechas anteriores" disabled={datePage === 0} onClick={() => setDatePage(p => p - 1)}>‹</button>
                <span aria-live="polite">{days.length > 0 ? `Días ${datePage * 14 + 1}–${Math.min(days.length, (datePage + 1) * 14)} de ${days.length}` : 'Cargando fechas…'}</span>
                <button type="button" aria-label="Próximas fechas" disabled={(datePage + 1) * 14 >= days.length} onClick={() => setDatePage(p => p + 1)}>›</button>
              </div>
              <div className={calendar.days}>
                {days.slice(datePage * 14, (datePage + 1) * 14).map((d, i) => {
                  const off = busy.includes(d.iso);
                  const index = datePage * 14 + i;
                  return <button type="button" key={d.iso} className={calendar.day}
                    aria-label={d.label + (off ? ', no disponible' : '')} aria-pressed={day === index}
                    disabled={off} onClick={() => setDay(index)}>
                    <small>{d.dow}</small><strong>{d.num}</strong>
                  </button>;
                })}
              </div>
              <p className={calendar.caption}>{when ? `Seleccionado: ${when}.` : 'Escoge una fecha.'} Los días tachados no están disponibles.</p>
            </div>
            {mode === 'slot' && (
              <>
                <span className="bk-title">¿A qué hora?</span>
                <div className={calendar.slots}>
                  {slots.map((sl) => {
                    const off = takenToday.includes(sl);
                    return (
                      <button
                        type="button"
                        key={sl}
                        disabled={off}
                        onClick={() => setTime(sl)}
                        className={`pill-btn${time === sl ? ' on' : ''}`}
                        style={{ height: 40, opacity: off ? 0.35 : 1, textDecoration: off ? 'line-through' : undefined, padding: 0 }}
                      >
                        {fmtSlot(sl)}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            {mode === 'range' && (
              <div className="field" style={{ width: 140 }}>
                <label htmlFor="bk_nights">Noches / días</label>
                <input id="bk_nights" type="number" min={1} max={maxNights} value={nights} onChange={(e) => setNights(Math.max(1, Math.min(maxNights, Number(e.target.value) || 1)))} />
              </div>
            )}
          </div>

          {/* Paso 3: tus datos */}
          <div className="bk-step" hidden={step !== 2}>
            <span className="bk-title">Algo que el negocio deba saber</span>
            <div className="field">
              <label htmlFor="bk_note">Nota (opcional)</label>
              <textarea id="bk_note" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={mode === 'slot' ? 'Ej. corte y barba, llego con mi hijo…' : 'Detalles de tu reserva…'} />
            </div>
            <div className="field">
              <label htmlFor="bk_coupon">Cupón</label>
              <input id="bk_coupon" value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} placeholder="Opcional" maxLength={30} />
            </div>
            <span className="sub">La reserva queda a tu nombre. Si no has entrado a tu cuenta, te lo pedimos al confirmar.</span>
          </div>

          {/* Paso 4: pagar */}
          <div className="bk-step" hidden={step !== 3}>
            <span className="bk-title">Revisa y confirma</span>
            <div className="bk-sum">
              {svc >= 0 && <div className="wz-row"><span>Servicio</span><b>{services[svc]?.name}</b></div>}
              <div className="wz-row"><span>Cuándo</span><b>{when}</b></div>
              <div className="wz-row"><span>Personas</span><b>{guests}</b></div>
              {resId && <div className="wz-row"><span>Con</span><b>{listing.resources?.find((r) => r.id === resId)?.name}</b></div>}
              {picked.length > 0 && <div className="wz-row"><span>Extras</span><b>{picked.map((i) => extras[i]?.name).join(', ')}</b></div>}
              {coupon && <div className="wz-row"><span>Cupón</span><b>{coupon} (se aplica al confirmar)</b></div>}
              {estimate ? (
                <div className="bk-total">
                  <span>{mode === 'range' || svcPrice != null ? 'Total' : 'Desde'}</span>
                  <span>{money(estimate)}</span>
                </div>
              ) : null}
            </div>
            <div className="bk-pay" role="radiogroup" aria-label="Cómo pagas">
              <label className={`bk-svc${pay === 'place' ? ' on' : ''}`}>
                <span>
                  <b>Pagar en el negocio</b>
                  <small>Pagas directo al llegar o cuando te confirmen</small>
                </span>
                <input type="radio" name="bk_pay" checked={pay === 'place'} onChange={() => setPay('place')} />
              </label>
              {listing.onlinePay && estimate ? (
                <label className={`bk-svc${pay === 'card' ? ' on' : ''}`}>
                  <span>
                    <b>Pagar ahora con tarjeta</b>
                    <small>Pago seguro y tu reserva queda pagada</small>
                  </span>
                  <input type="radio" name="bk_pay" checked={pay === 'card'} onChange={() => setPay('card')} />
                </label>
              ) : null}
            </div>
            <span className="sub" style={{ textAlign: 'center' }}>Recibes un código QR para el check-in.</span>
          </div>

          {bkErr && <div className="wz-err" role="alert">{bkErr}</div>}
          <div className="bk-nav">
            {step > 0 && (
              <button type="button" className="wz-back" onClick={() => next(step - 1)}>
                ← Atrás
              </button>
            )}
            {step < STEPS.length - 1 ? (
              <button type="button" className="cta grad" onClick={() => next(step + 1)}>
                Siguiente →
              </button>
            ) : (
              <Submit label={label} />
            )}
          </div>
        </form>
      )}

      {tab === 'Info' && (
        <div id={listing.bookable ? undefined : 'reservar'} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="info">{listing.about || 'Este negocio todavía no ha añadido su descripción.'}</div>
          {showDetails && (listing.week ? (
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
          ) : null)}
          {showDetails && listing.website && (
            <a className="info" href={listing.website.startsWith('http') ? listing.website : `https://${listing.website}`} target="_blank" rel="noopener" style={{ fontWeight: 700, color: '#2b2b2b' }}>
              Sitio web ↗
            </a>
          )}
          {showDetails && listing.address && (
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
