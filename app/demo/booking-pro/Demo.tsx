'use client';
import { useState } from 'react';
import { schedule, at, local, clock, dayPlus, money, type Staff, type Service } from '@/lib/agenda/core';
import s from './demo.module.css';
const team: Staff[] = ['Laura', 'Dani', 'Sofía'].map((name, i) => ({
  name,
  id: String(i),
  active: true,
  email: '',
  color: ['#2846e0', '#7a32d3', '#c33153'][i],
  days: [0, 1, 2, 3, 4, 5, 6],
  opens: 540,
  closes: 1080,
  commission: 2500,
}));
const menu: Service[] = ['Corte y estilo', 'Color y secado', 'Tratamiento'].map((name, i) => ({
  name,
  id: String(i),
  price: [3500, 8500, 5000][i],
  duration: [30, 90, 45][i],
  gap: i === 1 ? 30 : 0,
  offset_min: i === 1 ? 20 : 0,
  deposit: 0,
  buffer: 10,
  extra: false,
  staff: [],
  active: true,
  consent: '',
  question: '',
}));
type Appointment = {
  key: number;
  name: string;
  staff: number;
  service: number;
  time: number;
  day: number;
  paid: boolean;
  member: boolean;
};
const seed: Appointment[] = ['Lía', 'Eva', 'Mar', 'Ana'].map((name, i) => ({
  key: i,
  name,
  staff: i % 3,
  service: i % 3,
  time: [540, 570, 630, 780][i],
  day: 0,
  paid: false,
  member: false,
}));
const date = '2030-01-01';
function intervals(v: Appointment) {
  return schedule(at(dayPlus(date, v.day), clock(v.time)), team[v.staff], [menu[v.service]]).intervals;
}
function canBook(v: Appointment, rows: Appointment[]) {
  try {
    const slot = intervals(v);
    return !rows.some(
      (x) =>
        x.key !== v.key &&
        x.staff === v.staff &&
        x.day === v.day &&
        intervals(x).some(([a, b]) => slot.some(([c, d]) => c < b && d > a)),
    );
  } catch {
    return false;
  }
}
const timeLabel = (t: number) =>
  ((Math.floor(t / 60) + 11) % 12) + 1 + ':' + clock(t).slice(3) + (t < 720 ? ' am' : ' pm');
export default function Demo() {
  const [rows, setRows] = useState(seed),
    [admin, change] = useState(false),
    [day, setDay] = useState(0),
    [staff, pick] = useState(0),
    [service, choose] = useState(0),
    [selected, select] = useState(-1),
    [message, note] = useState(''),
    [pass, activate] = useState(false);
  const current = rows.find((r) => r.key === selected);
  const request: Appointment = current
    ? { ...current, day, staff }
    : {
        key: Math.max(3, ...rows.map((v) => v.key)) + 1,
        name: 'Mi cita',
        staff,
        service,
        time: 540,
        day,
        paid: false,
        member: false,
      };
  const slots = Array.from({ length: 36 }, (_, i) => 540 + i * 15).filter((time) =>
    canBook({ ...request, time }, rows),
  );
  const credits = pass ? 3 - rows.filter((x) => x.member).length : 0;
  const today = rows.filter((r) => r.day === day).sort((a, b) => a.time - b.time);
  const total = today.reduce((n, r) => n + (r.paid && !r.member ? menu[r.service].price : 0), 0);
  const dateBase = local(new Date()).slice(0, 10);
  function save(time: number) {
    const v = { ...request, time };
    if (!canBook(v, rows)) return;
    setRows([...rows.filter((r) => r.key !== v.key), v]);
    select(-1);
    change(true);
    note(
      (current ? 'Cita actualizada' : 'Cita confirmada') + ' · ' + team[staff].name + ' · ' + timeLabel(time),
    );
  }
  function edit(v: Appointment) {
    select(v.key);
    choose(v.service);
    pick(v.staff);
    change(false);
    note('Selecciona profesional, día y hora para mover la cita.');
  }
  function reset() {
    setRows(seed);
    change(false);
    select(-1);
    activate(false);
    setDay(0);
    choose(0);
    pick(0);
    note('Demo reiniciada.');
  }
  return (
    <div className={s.page}>
      <header>
        <small>
          PICHEA CONNECT <span>DEMO</span>
        </small>
        <h1>Booking Pro</h1>
        <p>Estudio Azul · San Juan</p>
        <div className={s.metrics}>
          <div>
            <b>{today.length}</b>Citas
          </div>
          <div>
            <b>{money(total)}</b>Caja del día
          </div>
          <div>
            <b>{money(total / 4)}</b>Comisión en caja
          </div>
        </div>
      </header>
      <div className={s.switcher}>
        {['Reservar', 'Mi negocio'].map((x, i) => (
          <button
            key={x}
            aria-pressed={admin === !!i}
            onClick={() => {
              change(!!i);
              select(-1);
              note('');
            }}
          >
            {x}
          </button>
        ))}
      </div>
      <div className={s.dates}>
        {Array.from({ length: 5 }, (_, i) => {
          const d = new Date(dayPlus(dateBase, i) + 'T12:00Z');
          return (
            <button key={i} onClick={() => setDay(i)} aria-pressed={day === i}>
              {i === 0
                ? 'Hoy'
                : d.toLocaleDateString('es-PR', { weekday: 'short', timeZone: 'America/Puerto_Rico' })}
              <b>{d.getUTCDate()}</b>
            </button>
          );
        })}
      </div>
      {message && (
        <p className={s.notice} role="status">
          {message}
        </p>
      )}
      {admin ? (
        <>
          <h2>Agenda del equipo</h2>
          {team.map((p, i) => (
            <section key={p.id}>
              <h3 style={{ color: p.color }}>
                {p.name} <small> · 9 am – 6 pm</small>
              </h3>
              {!today.some((v) => v.staff === i) && <p>Sin citas</p>}
              {today
                .filter((v) => v.staff === i)
                .map((v) => (
                  <article key={v.key}>
                    <strong>
                      {timeLabel(v.time)} · {v.name}
                    </strong>
                    <p>
                      {menu[v.service].name} · {money(menu[v.service].price)}
                    </p>
                    {v.paid ? (
                      <b>{v.member ? 'Sesión canjeada' : 'Pago simulado registrado'}</b>
                    ) : (
                      <div className={s.actions}>
                        <button onClick={() => edit(v)}>Mover</button>
                        <button
                          onClick={() => {
                            setRows(rows.filter((x) => x.key !== v.key));
                            note('Horario liberado.');
                          }}
                        >
                          Cancelar
                        </button>
                        <button
                          onClick={() => {
                            setRows(rows.map((r) => (r.key === v.key ? { ...v, paid: true } : r)));
                            note('Cobro simulado · ' + money(menu[v.service].price));
                          }}
                        >
                          Cobrar
                        </button>
                        {v.name === 'Mi cita' && v.service === 0 && credits > 0 && (
                          <button
                            onClick={() => {
                              setRows(
                                rows.map((r) => (r.key === v.key ? { ...v, member: true, paid: true } : r)),
                              );
                              note('Sesión aplicada. Quedan ' + (credits - 1) + '.');
                            }}
                          >
                            Canjear sesión
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                ))}
            </section>
          ))}
        </>
      ) : (
        <>
          <h2>{current ? 'Cambiar cita' : 'Elige tu servicio'}</h2>
          {menu.map((item, i) => (
            <button
              className={s.service}
              key={item.id}
              aria-pressed={service === i}
              disabled={!!current && i !== service}
              onClick={() => choose(i)}
            >
              <div>
                {item.name}
                <small>
                  {item.duration} min{item.gap ? ' · 30 min de procesamiento' : ''}
                </small>
              </div>
              <b>{money(item.price)}</b>
            </button>
          ))}
          <h2>Profesional</h2>
          <div className={s.actions}>
            {team.map((p, i) => (
              <button key={p.id} aria-pressed={staff === i} onClick={() => pick(i)}>
                {p.name}
              </button>
            ))}
          </div>
          <h2>{current ? 'Mover a las' : 'Toca una hora para reservar'}</h2>
          <div className={s.slots}>
            {slots.map((m) => (
              <button key={m} onClick={() => save(m)}>
                {timeLabel(m)}
              </button>
            ))}
          </div>
          {!slots.length && <p>Selecciona otro día o profesional.</p>}
          <section>
            <h3>Club Estilo · 3 cortes al mes</h3>
            <p>
              {pass
                ? credits + ' sesiones disponibles'
                : 'Reserva un corte y canjea una sesión en Mi negocio.'}
            </p>
            <button
              onClick={() => {
                activate(true);
                note('Membresía de ejemplo activada.');
              }}
              disabled={pass}
            >
              {pass ? 'Membresía de prueba activa' : 'Simular membresía'}
            </button>
          </section>
        </>
      )}
      <footer>
        Datos ficticios. Sin cobros ni mensajes. Al recargar se reinicia la demo.
        <button onClick={reset}>Reiniciar demo</button>
      </footer>
    </div>
  );
}
