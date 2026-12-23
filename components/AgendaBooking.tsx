'use client';
import { useState, useMemo } from 'react';
import { at, clock, schedule, money, type Staff, type Service } from '@/lib/agenda/core';
import { agendaAction } from '@/app/actions/agenda';
import css from './agenda.module.css';
export type PublicStaff = Omit<Staff, 'email' | 'commission'>;
type Props = {
  shop: string;
  admin: boolean;
  day: string;
  people: PublicStaff[];
  items: Service[];
  busy: { staff: string; a: number; b: number }[];
  policy: string;
  lead: number;
  cutoff: number;
  revision: string;
  referral: string;
  now: number;
};
export function BookingForm({
  shop,
  admin,
  day,
  people,
  items,
  busy,
  policy,
  lead,
  cutoff,
  revision,
  referral,
  now,
}: Props) {
  const [staff, pick] = useState(people[0]?.id),
    [service, choose] = useState(''),
    [add, toggle] = useState<string[]>([]);
  const person = people.find((p) => p.id === staff);
  const options = items.filter((i) => !i.staff.length || i.staff.includes(staff));
  const main = options.find((i) => i.id === service && !i.extra) || options.find((i) => !i.extra);
  const selected = main ? [main, ...options.filter((i) => i.id !== main.id && add.includes(i.id))] : [];
  const slots = useMemo(() => {
    if (!person || !selected.length) return [];
    const out: string[] = [];
    for (let m = person.opens; m < person.closes; m += 15) {
      const d = at(day, clock(m));
      if (+d <= now + (admin ? 0 : lead * 60000)) continue;
      try {
        const plan = schedule(d, { ...person, email: '', commission: 0 }, selected);
        if (!busy.some((b) => b.staff === staff && plan.intervals.some(([a, z]) => a < b.b && z > b.a)))
          out.push(clock(m));
      } catch {
        break;
      }
    }
    return out;
  }, [person, day, service, add, busy, items, now, lead, admin, staff]);
  const deposit = selected.reduce((s, x) => s + x.deposit, 0);
  return (
    <form action={agendaAction}>
      {admin && <input type="hidden" name="admin" value="1" />}
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="shop" value={shop} />
      <input type="hidden" name="revision" value={revision} />
      <input type="hidden" name="ref" value={referral} />
      <div className={css.grid}>
        <label>
          Profesional
          <select
            name="staff"
            value={staff}
            onChange={(e) => {
              pick(e.target.value);
              choose('');
              toggle([]);
            }}
          >
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        {main && (
          <label>
            Servicio
            <select
              name="main"
              value={main.id}
              onChange={(e) => {
                choose(e.target.value);
                toggle([]);
              }}
            >
              {options
                .filter((i) => !i.extra)
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} · {money(i.price)}
                  </option>
                ))}
            </select>
          </label>
        )}
      </div>
      {!main ? (
        <p>Sin servicios asignados.</p>
      ) : (
        <>
          {options.length > 1 && (
            <details>
              <summary>Combinar servicios y añadir extras</summary>
              {options
                .filter((i) => i.id !== main.id)
                .map((i) => (
                  <label key={i.id}>
                    <input
                      name="extras"
                      type="checkbox"
                      checked={add.includes(i.id)}
                      value={i.id}
                      onChange={(e) =>
                        toggle(e.target.checked ? [...add, i.id] : add.filter((x) => x !== i.id))
                      }
                    />
                    {i.name} · +{money(i.price)} · {i.duration} min
                  </label>
                ))}
            </details>
          )}
          <div className={css.total}>
            <b>
              {money(selected.reduce((s, x) => s + x.price, 0))} ·{' '}
              {selected.reduce((s, x) => s + x.duration, 0)} min
            </b>
            {deposit > 0 && (
              <span>{admin ? 'Reserva manual sin depósito' : 'Depósito ' + money(deposit)}</span>
            )}
          </div>
          {!admin && (
            <button className={css.light} name="op" value="wait" formNoValidate>
              Avisarme si se libera un turno este día
            </button>
          )}
          {!slots.length ? (
            <p>No quedan turnos para esta selección. Prueba otra fecha.</p>
          ) : (
            <>
              <div className={css.grid}>
                <label>
                  Hora de Puerto Rico
                  <select name="time">
                    {slots.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Visitas
                  <input
                    name="repeat"
                    type="number"
                    min={1}
                    max={deposit && !admin ? 1 : 12}
                    defaultValue={1}
                  />
                </label>
                <label>
                  Cada cuántas semanas
                  <input type="number" name="weeks" min="1" max="8" defaultValue="1" />
                </label>
                <label>
                  Nombre
                  <input name="name" required maxLength={120} />
                </label>
                <label>
                  Teléfono
                  <input name="phone" type="tel" placeholder="+17875550100" />
                </label>
                {admin && (
                  <label>
                    Correo del cliente
                    <input list="bpclients" type="email" name="email" />
                  </label>
                )}
              </div>
              {selected.map((i) => (
                <div key={i.id}>
                  {i.question && (
                    <label>
                      {i.question}
                      <input required name={'q' + i.id} maxLength={500} />
                    </label>
                  )}
                  {i.consent && (
                    <label>
                      <input type="checkbox" name={'agree' + i.id} required />
                      {admin ? 'El cliente aceptó · ' : ''}
                      {i.consent}
                    </label>
                  )}
                </div>
              ))}
              {!admin && (
                <>
                  <p>
                    {policy} Cambios hasta {cutoff} horas antes. Para cancelar una cita pagada, contacta al
                    negocio. El depósito cuenta para el total.
                  </p>
                  <label>
                    <input type="checkbox" required name="terms" />
                    Acepto las condiciones de la cita.
                  </label>
                  <label>
                    <input type="checkbox" name="sms" />
                    Recibir avisos de mi cita por SMS si están disponibles.
                  </label>
                  <label>
                    <input type="checkbox" name="marketing" />
                    Recibir invitaciones para volver a reservar.
                  </label>
                </>
              )}
              <button name="op" value="new">
                {admin ? 'Crear cita' : deposit ? 'Continuar al pago' : 'Confirmar cita'}
              </button>
            </>
          )}
        </>
      )}
    </form>
  );
}
export function Board({
  shop,
  day,
  people,
  visits,
}: {
  shop: string;
  day: string;
  people: PublicStaff[];
  visits: { id: string; staff: string; title: string; time: string; move: boolean }[];
}) {
  const [moving, set] = useState('');
  const active = visits.find((v) => v.id === moving);
  return (
    <div className={css.board}>
      {people.map((p) => (
        <div key={p.id} style={{ borderTop: '5px solid ' + p.color }}>
          <h3>{p.name}</h3>
          {visits
            .filter((v) => v.staff === p.id)
            .map((v) => (
              <button
                type="button"
                className={css.ticket}
                key={v.id}
                draggable={v.move}
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/plain', v.id);
                  set(v.id);
                }}
                onClick={() => v.move && set(moving === v.id ? '' : v.id)}
              >
                <b>{v.time}</b> {v.title}
              </button>
            ))}
          <form
            action={agendaAction}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              set(e.dataTransfer.getData('text/plain'));
            }}
          >
            <input type="hidden" name="shop" value={shop} />
            <input type="hidden" name="visit" value={active?.id || ''} />
            <input type="hidden" name="staff" value={p.id} />
            <input type="hidden" name="admin" value="1" />
            <input type="hidden" name="op" value="move" />
            {active ? (
              <>
                <b>Mover {active.title}</b>
                <input type="date" aria-label="Nueva fecha" name="day" defaultValue={day} required />
                <input
                  aria-label="Nueva hora"
                  type="time"
                  name="time"
                  key={active.id}
                  defaultValue={active.time}
                  required
                />
                <button>Mover aquí</button>
              </>
            ) : (
              <small>Toca o arrastra una cita para cambiarla de horario.</small>
            )}
          </form>
        </div>
      ))}
    </div>
  );
}
