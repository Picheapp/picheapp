'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { marketingProfile, topicAmount, topicCards, topicName, type BusinessTopic, type businessTopic } from '@/lib/ai-business-booking';
import { bookingSteps, listingKind } from '@/lib/listing-kind';
import { createBooking } from '@/app/actions';
import { addDays, fmtSlot, makeSlots, rangePrice, slotInHours, type BookingMode } from '@/lib/booking';
import { resourceAvailable } from '@/lib/resource-schedule';
import calendar from './booking-calendar.module.css';
import ui from './booking.module.css';
import { weekLines, type Week } from '@/lib/hours';

const DOW = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

type Props = {
  listing: {
    id: string;
    about: string;
    address: string;
    bg: string;
    bookable: boolean;
    /** Categoría de la ficha: decide qué se pregunta. */
    category?: string;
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

function makeDays(count: number): Day[] {
  const out: Day[] = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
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
    <button className="cta grad" type="submit" disabled={pending} >
      {pending ? 'Enviando…' : label}
    </button>
  );
}

const money = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: n % 1 ? 2 : 0 });

const short = (d: Day) => new Date(`${d.iso}T12:00:00`).toLocaleDateString('es-PR', { day: 'numeric', month: 'short' });

export default function BusinessTabs({ listing, topic, busy: busyIn = [], taken = {}, showDetails = true, branded = false }: Props) {
  const mode: BookingMode = listing.mode || 'day';
  const kind = listingKind(listing.category || '', mode);
  const agency = listing.id === marketingProfile;
  const range = mode === 'range';
  // Una estadía se planifica con más tiempo que una cita.
  const horizon = range ? 90 : 30;
  const root = useRef<HTMLFormElement>(null);
  const [days, setDays] = useState<Day[]>([]);
  const busy = useMemo(() => {
    const wk = listing.weekHours;
    const closed = wk ? wk.map((d, i) => (d ? -1 : i)).filter((i) => i >= 0) : [];
    if (!closed.length) return busyIn;
    const extra = makeDays(horizon).filter((d) => closed.includes(new Date(`${d.iso}T12:00:00`).getDay())).map((d) => d.iso);
    return [...busyIn, ...extra];
  }, [busyIn, listing.weekHours, horizon]);
  const [day, setDay] = useState(-1);
  const [ending, setEnding] = useState(false);
  const [datePage, setDatePage] = useState(0);
  const [time, setTime] = useState('');
  const [nights, setNights] = useState(1);
  const [picked, setPicked] = useState<number[]>([]);
  const extras = listing.extras || [];
  const extrasTotal = picked.reduce((n, i) => n + Number(extras[i]?.price || 0), 0);
  const services = kind.servicesAreMenu ? [] : (listing.services || []).filter((x) => x && x.name);
  const resources = listing.resources || [];
  const [svc, setSvc] = useState(-1);
  const [area, setArea] = useState<BusinessTopic | ''>(topic && topic.id !== 'general' ? topic.id : '');
  const [step, setStep] = useState(0);
  const [guests, setGuests] = useState(kind.defaultGuests);
  const [resId, setResId] = useState('');
  const [note, setNote] = useState('');
  const [coupon, setCoupon] = useState('');
  const [pay, setPay] = useState<'place' | 'card'>('place');
  const [bkErr, setBkErr] = useState('');
  const steps = bookingSteps(mode, Boolean(agency || services.length || resources.length || extras.length || kind.guests));
  const current = steps[step];
  const stepName = {
    que: agency || services.length ? 'Servicio' : kind.guests ? (kind.guestUnit[1][0].toUpperCase() + kind.guestUnit[1].slice(1)) : 'Opciones',
    cuando: range ? 'Fechas' : mode === 'slot' ? 'Día y hora' : 'Fecha',
    confirmar: 'Confirmar',
  };

  useEffect(() => {
    const d = makeDays(horizon);
    setDays(d);
    const free = d.findIndex((x) => !busy.includes(x.iso));
    setDatePage(free < 0 ? 0 : Math.floor(free / 14));
  }, [busy, horizon]);

  // Mientras la reserva está en pantalla, la barra de abajo se quita para que haya un solo botón principal.
  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const html = document.documentElement;
    const io = new IntersectionObserver(([x]) => html.toggleAttribute('data-booking-open', x.isIntersecting), { rootMargin: '-15% 0px -25% 0px' });
    io.observe(el);
    return () => { io.disconnect(); html.removeAttribute('data-booking-open'); };
  }, []);

  const slots = useMemo(() => makeSlots(listing.openHour ?? 9, listing.closeHour ?? 18, listing.slotMinutes ?? 60), [listing.openHour, listing.closeHour, listing.slotMinutes]);
  const iso = days[day]?.iso || '';
  const dow = iso ? new Date(`${iso}T12:00:00`).getDay() : -1;
  const unavailable = mode==='slot' && iso && listing.bookedSlots ? slots.filter(s=>{
    const booked=listing.bookedSlots?.[iso+'|'+s] || [];
    if(!resources.length) return booked.length>0;
    const free=resources.filter(r=>!booked.includes(r.id)&&resourceAvailable(r.booking_schedule,iso,s,listing.slotMinutes??60));
    return free.length<=booked.filter(r=>r===null).length || (resId && !free.some(r=>r.id===resId));
  }) : taken[iso] || [];
  const now = new Date();
  const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const openSlots = slots.filter((s) => !unavailable.includes(s)
    && !(day === 0 && s <= clock)
    && !(listing.weekHours && dow >= 0 && !slotInHours(listing.weekHours[dow], s, listing.slotMinutes ?? 60)));
  const slotGroups = [
    { name: 'Mañana', items: openSlots.filter((s) => s < '12:00') },
    { name: 'Tarde', items: openSlots.filter((s) => s >= '12:00' && s < '18:00') },
    { name: 'Noche', items: openSlots.filter((s) => s >= '18:00') },
  ].filter((g) => g.items.length);
  useEffect(() => setTime(''), [iso, resId]);

  // en modo rango, no permitir que las noches choquen con un día ocupado
  const maxNights = useMemo(() => {
    if (!range || day < 0) return 30;
    let n = 0;
    for (let i = day; i < days.length && n < 30; i++) {
      if (i > day && busy.includes(days[i].iso)) break;
      n++;
    }
    return Math.max(1, n);
  }, [range, day, days, busy]);

  function pickDay(index: number) {
    setBkErr('');
    if (range && ending && index > day && index - day <= maxNights) {
      setNights(index - day);
      setEnding(false);
      return;
    }
    if (busy.includes(days[index].iso)) return;
    setDay(index);
    setNights(1);
    setEnding(range);
  }

  const svcPrice = svc >= 0 && services[svc]?.price != null ? Number(services[svc].price) : null;
  const fixed = agency && svc < 0 ? topicAmount(area) : undefined;
  const base =
    fixed !== undefined ? fixed : range ? (iso ? rangePrice(iso, nights, listing.priceDay ?? null, listing.priceWeekend ?? null) : null) : svcPrice ?? listing.priceFrom ?? null;
  const estimate = base || extrasTotal ? (base || 0) + extrasTotal : null;
  const canPayCard = Boolean(listing.onlinePay && estimate);

  function next(n: number) {
    setBkErr('');
    if (n > step) {
      if (current === 'que' && agency && !area && svc < 0) return setBkErr('Escoge en qué te ayudamos.');
      if (current === 'que' && !agency && !range && services.length > 0 && svc < 0) return setBkErr('Escoge un servicio.');
      if (current === 'cuando' && (!iso || busy.includes(iso))) return setBkErr(range ? 'Escoge tus fechas.' : 'Escoge un día.');
      if (current === 'cuando' && mode === 'slot' && !time) return setBkErr('Escoge una hora.');
    }
    setStep(n);
    root.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }

  const count = (n: number, u: [string, string]) => `${n} ${n === 1 ? u[0] : u[1]}`;
  const endLabel = range && days[day] ? days[day + nights]?.label || new Date(`${addDays(iso, nights)}T12:00:00`).toLocaleDateString('es-PR', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  const when = !days[day]
    ? ''
    : mode === 'slot'
      ? `${days[day].label}${time ? `, ${fmtSlot(time)}` : ''}`
      : range
        ? `${days[day].label} al ${endLabel}`
        : days[day].label;
  const chosen = svc >= 0 ? services[svc].name : area ? topicName(area) : '';
  const nextLabel = current === 'que' && chosen ? `Continuar con ${chosen}`
    : current === 'cuando' && mode === 'slot' && time ? `Continuar, ${fmtSlot(time)}`
    : current === 'cuando' && range && iso ? `Continuar, ${count(nights, kind.unit)}`
    : 'Continuar';
  const label = pay === 'card' && canPayCard && estimate ? `Pagar ${money(estimate)}` : kind.kind === 'visita' ? 'Enviar solicitud' : kind.kind === 'consulta' ? 'Agendar consulta' : 'Confirmar reserva';
  const topicId = area || topic?.id;

  return (
    <div className={ui.wrap}>
      {listing.bookable && (
        <form id="reservar" ref={root} action={createBooking} className={ui.card} aria-labelledby="bk-heading">
          {topicId && <input type="hidden" name="ai_topic" value={topicId} />}
          <input type="hidden" name="listing_id" value={listing.id} />
          {branded && <input type="hidden" name="vista_reserva" value="marca" />}
          <input type="hidden" name="date" value={iso} />
          {mode === 'slot' && <input type="hidden" name="time" value={time} />}
          {range && <input type="hidden" name="nights" value={nights} />}
          <input type="hidden" name="guests" value={kind.guests ? guests : 1} />
          <input type="hidden" name="resource_id" value={resId} />
          <input type="hidden" name="note" value={note} />
          <input type="hidden" name="coupon" value={coupon} />
          <input type="hidden" name="pay" value={pay} />
          {svc >= 0 && <input type="hidden" name="service" value={services[svc]?.name || ''} />}
          {picked.map((i) => (
            <input key={i} type="hidden" name={`extra_${i}`} value="on" />
          ))}

          <div className={ui.head}>
            <h2 id="bk-heading">{kind.title}</h2>
            {listing.priceFrom && !range && !services.length && !agency ? <span>Desde {money(listing.priceFrom)}</span>
              : range && listing.priceDay ? <span>{money(listing.priceDay)} por {kind.unit[0]}</span> : null}
          </div>

          <ol className={ui.steps} aria-label="Pasos de la reserva">
            {steps.map((x, i) => (
              <li key={x}>
                <button type="button" data-state={i === step ? 'on' : i < step ? 'done' : undefined} disabled={i > step} onClick={() => i < step && next(i)} aria-current={i === step ? 'step' : undefined}>
                  {stepName[x]}
                </button>
              </li>
            ))}
          </ol>

          <div className={ui.step} hidden={current !== 'que'}>
            {agency && (
              <fieldset className={ui.group}>
                <legend>¿En qué te ayudamos?</legend>
                <div className={ui.topics}>
                  {topicCards.map((x) => (
                    <button type="button" key={x.id} className={ui.topic} data-lead={!x.image || undefined} aria-pressed={area === x.id} onClick={() => { setArea(x.id); setBkErr(''); }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {x.image && <img src={`/ai-business-media/${x.image}.webp`} alt="" width={506} height={333} loading="lazy" />}
                      <span className={ui.topicText}><b>{topicName(x.id)}</b><small>{x.note}</small></span>
                      {x.price && <span className={ui.price}>{x.price}</span>}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            {services.length > 0 && (
              <fieldset className={ui.group}>
                <legend>{agency ? 'O escoge un servicio' : '¿Qué servicio quieres?'}</legend>
                <div className={ui.list}>
                  {services.map((x, i) => (
                    <button type="button" key={i} className={ui.option} aria-pressed={svc === i} onClick={() => { setSvc(svc === i ? -1 : i); setBkErr(''); }}>
                      <span className={ui.dot} aria-hidden="true" />
                      <span className={ui.optionText}>
                        <b>{x.name}</b>
                        {x.duration && <small>{x.duration}</small>}
                        {x.description && <small>{x.description}</small>}
                      </span>
                      <span className={ui.price}>{x.price != null ? money(Number(x.price)) : 'Consultar'}</span>
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            {kind.guests && (
              <div className={ui.group} role="group" aria-label={kind.guests}>
                <span className={ui.legend}>{kind.guests}</span>
                <div className={ui.stepper}>
                  <button type="button" aria-label={`Quitar ${kind.guestUnit[0]}`} disabled={guests <= 1} onClick={() => setGuests((n) => Math.max(1, n - 1))}>−</button>
                  <output aria-live="polite">{count(guests, kind.guestUnit)}</output>
                  <button type="button" aria-label={`Añadir ${kind.guestUnit[0]}`} disabled={guests >= 50} onClick={() => setGuests((n) => Math.min(50, n + 1))}>+</button>
                </div>
              </div>
            )}
            {resources.length > 0 && (
              <fieldset className={ui.group}>
                <legend>{resources.every((r) => r.kind === 'persona') ? '¿Con quién?' : '¿Alguna preferencia?'}</legend>
                <div className={ui.chips}>
                  {[{ id: '', name: 'Cualquiera' }, ...resources].map((r) => (
                    <button type="button" key={r.id} className={ui.chip} aria-pressed={resId === r.id} onClick={() => setResId(r.id)}>{r.name}</button>
                  ))}
                </div>
              </fieldset>
            )}
            {extras.length > 0 && (
              <fieldset className={ui.group}>
                <legend>Añade algo más</legend>
                <div className={ui.list}>
                  {extras.map((x, i) => {
                    const on = picked.includes(i);
                    return (
                      <button type="button" key={i} className={ui.option} aria-pressed={on} onClick={() => setPicked((p) => (on ? p.filter((n) => n !== i) : [...p, i]))}>
                        <span className={ui.check} aria-hidden="true" />
                        <span className={ui.optionText}><b>{x.name}</b></span>
                        <span className={ui.price}>+{money(Number(x.price))}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            )}
          </div>

          <div className={ui.step} hidden={current !== 'cuando'}>
            <span className={ui.legend}>{kind.dateQuestion}</span>
            <div className={calendar.calendar} aria-label="Calendario de fechas">
              <div className={calendar.head}>
                <button type="button" aria-label="Fechas anteriores" disabled={datePage === 0} onClick={() => setDatePage(p => p - 1)}>‹</button>
                <span aria-live="polite">{days.length > 0 ? `${short(days[datePage * 14])} al ${short(days[Math.min(days.length, (datePage + 1) * 14) - 1])}` : 'Cargando fechas…'}</span>
                <button type="button" aria-label="Próximas fechas" disabled={(datePage + 1) * 14 >= days.length} onClick={() => setDatePage(p => p + 1)}>›</button>
              </div>
              <div className={calendar.days}>
                {days.slice(datePage * 14, (datePage + 1) * 14).map((d, i) => {
                  const index = datePage * 14 + i;
                  const checkout = range && ending && index > day && index - day <= maxNights;
                  const off = busy.includes(d.iso) && !checkout;
                  const edge = day === index || (range && !ending && day >= 0 && index === day + nights);
                  return <button type="button" key={d.iso} className={calendar.day}
                    data-between={(range && !ending && day >= 0 && index > day && index < day + nights) || undefined}
                    aria-label={d.label + (off ? ', no disponible' : '')} aria-pressed={edge}
                    disabled={off} onClick={() => pickDay(index)}>
                    <small>{d.dow}</small><strong>{d.num}</strong>
                  </button>;
                })}
              </div>
              <p className={calendar.caption} aria-live="polite">{range && ending ? `Desde el ${days[day]?.label}. Ahora toca el último día.` : when ? `${when[0].toUpperCase()}${when.slice(1)}` : 'Los días tachados no están disponibles.'}</p>
            </div>
            {range && day >= 0 && (
              <div className={ui.stepper}>
                <button type="button" aria-label={`Quitar ${kind.unit[0]}`} disabled={nights <= 1} onClick={() => { setEnding(false); setNights((n) => Math.max(1, n - 1)); }}>−</button>
                <output aria-live="polite">{count(nights, kind.unit)}</output>
                <button type="button" aria-label={`Añadir ${kind.unit[0]}`} disabled={nights >= maxNights} onClick={() => { setEnding(false); setNights((n) => Math.min(maxNights, n + 1)); }}>+</button>
              </div>
            )}
            {mode === 'slot' && (day < 0
              ? <p className={ui.hint}>Escoge un día para ver las horas.</p>
              : slotGroups.length === 0
                ? <p className={ui.hint}>No quedan horas ese día. Prueba con otro.</p>
                : slotGroups.map((g) => (
                  <fieldset key={g.name} className={ui.group}>
                    <legend>{g.name}</legend>
                    <div className={calendar.slots}>
                      {g.items.map((sl) => (
                        <button type="button" key={sl} className={ui.chip} aria-pressed={time === sl} onClick={() => { setTime(sl); setBkErr(''); }}>{fmtSlot(sl)}</button>
                      ))}
                    </div>
                  </fieldset>
                )))}
          </div>

          <div className={ui.step} hidden={current !== 'confirmar'}>
            <dl className={ui.summary}>
              {chosen && <div><dt>Servicio</dt><dd>{chosen}</dd></div>}
              <div><dt>{range ? 'Fechas' : 'Cuándo'}</dt><dd>{when}{range ? ` (${count(nights, kind.unit)})` : ''}</dd></div>
              {kind.guests && <div><dt>Van</dt><dd>{count(guests, kind.guestUnit)}</dd></div>}
              {resId && <div><dt>Con</dt><dd>{resources.find((r) => r.id === resId)?.name}</dd></div>}
              {picked.length > 0 && <div><dt>Extras</dt><dd>{picked.map((i) => extras[i]?.name).join(', ')}</dd></div>}
              {estimate ? <div className={ui.total}><dt>{range || svcPrice != null || fixed ? 'Total' : 'Desde'}</dt><dd>{money(estimate)}</dd></div> : null}
            </dl>
            <div className="field">
              <label htmlFor="bk_note">{kind.noteLabel}</label>
              <textarea id="bk_note" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={kind.notePlaceholder} />
            </div>
            <details className={ui.coupon}>
              <summary>Tengo un cupón</summary>
              <div className="field">
                <label htmlFor="bk_coupon">Código del cupón</label>
                <input id="bk_coupon" value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} maxLength={30} />
              </div>
            </details>
            {canPayCard ? (
              <fieldset className={ui.group}>
                <legend>¿Cómo quieres pagar?</legend>
                <div className={ui.list}>
                  {([['place', 'Directo al negocio', 'Al llegar o cuando te confirmen'], ['card', 'Ahora con tarjeta', 'Tu reserva queda pagada']] as const).map(([id, name, hint]) => (
                    <button type="button" key={id} className={ui.option} aria-pressed={pay === id} onClick={() => setPay(id)}>
                      <span className={ui.dot} aria-hidden="true" />
                      <span className={ui.optionText}><b>{name}</b><small>{hint}</small></span>
                    </button>
                  ))}
                </div>
              </fieldset>
            ) : null}
            <p className={ui.hint}>
              {!canPayCard && area !== 'llamada' ? `${kind.payLabel} ` : ''}Si no has entrado a tu cuenta, te lo pedimos al confirmar.
            </p>
          </div>

          {bkErr && <div className="wz-err" role="alert">{bkErr}</div>}
          <div className={ui.nav}>
            {step > 0 && (
              <button type="button" className={ui.back} onClick={() => next(step - 1)}>
                Atrás
              </button>
            )}
            {step < steps.length - 1 ? (
              <button type="button" className="cta grad" onClick={() => next(step + 1)}>
                {nextLabel}
              </button>
            ) : (
              <Submit label={label} />
            )}
          </div>
        </form>
      )}

      {(!branded || listing.about) && (
        <div id={listing.bookable ? undefined : 'reservar'} className={ui.about}>
          <h2>Sobre el negocio</h2>
          <p>{listing.about || 'Este negocio todavía no ha añadido su descripción.'}</p>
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
    </div>
  );
}
