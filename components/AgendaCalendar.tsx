'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { agendaAction } from '@/app/actions/agenda';
import css from './agenda-calendar.module.css';

export type CalPerson = { id: string; name: string; color: string; opens: number; closes: number; days: number[] };
export type CalVisit = {
  id: string;
  staff: string;
  client: string;
  service: string;
  start: number;
  end: number;
  state: string;
  amount: number;
  paid: number;
};

const STEP = 15; // minutos por fila
const ROW = 18; // píxeles por fila de 15 minutos
const PPM = ROW / STEP;
const WEEK = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'];
const STATES: Record<string, string> = {
  confirmed: 'Confirmada',
  done: 'Completada',
  hold: 'Esperando depósito',
  absent: 'Ausente',
  block: 'Bloqueo',
};
const PALETTE = [
  ['#fde7ec', '#e0567a'],
  ['#dff3f1', '#2a9d8f'],
  ['#e6e8fb', '#6c63d8'],
  ['#fff1dc', '#e0912a'],
  ['#e3f1e2', '#3f9b4b'],
  ['#e5f0fb', '#3a7bd5'],
  ['#f6e6f7', '#b04fb7'],
];

const hhmm = (m: number) => {
  const h = Math.floor(m / 60),
    mm = m % 60;
  return h + ':' + String(mm).padStart(2, '0');
};
const pad = (m: number) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const money = (c: number) => '$' + (c / 100).toFixed(2);
function plusDays(day: string, n: number) {
  const d = new Date(day + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const dow = (day: string) => new Date(day + 'T12:00:00Z').getUTCDay();
function hue(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || '?'
  );
}
function prNow() {
  const s = new Date(Date.now() - 4 * 3600000).toISOString();
  return { day: s.slice(0, 10), min: Number(s.slice(11, 13)) * 60 + Number(s.slice(14, 16)) };
}

export default function AgendaCalendar({
  shop,
  day,
  today,
  nowMin,
  basePath,
  people,
  visits,
  newHref,
  tabs,
}: {
  shop: string;
  day: string;
  today: string;
  nowMin: number;
  basePath: string;
  people: CalPerson[];
  visits: CalVisit[];
  newHref?: string;
  tabs?: { label: string; href: string; icon: string; on?: boolean }[];
}) {
  const [now, setNow] = useState({ day: today, min: nowMin });
  const [open, setOpen] = useState<string>('');
  const [moving, setMoving] = useState<string>('');
  const [target, setTarget] = useState<{ staff: string; min: number } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(prNow()), 60000);
    return () => clearInterval(t);
  }, []);

  const weekday = dow(day);
  const monday = plusDays(day, -((weekday + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => plusDays(monday, i));
  const working = people.filter((p) => p.days.includes(weekday));

  const [from, to] = useMemo(() => {
    const opens = working.map((p) => p.opens).concat(visits.map((v) => v.start));
    const closes = working.map((p) => p.closes).concat(visits.map((v) => v.end));
    const a = opens.length ? Math.min(...opens) : 540;
    const b = closes.length ? Math.max(...closes) : 1080;
    return [Math.max(0, Math.floor(a / 60) * 60 - 60), Math.min(1440, Math.ceil(b / 60) * 60 + 60)];
  }, [working, visits]);
  const rows = (to - from) / STEP;
  const height = rows * ROW;
  const range = working.length
    ? hhmm(Math.min(...working.map((p) => p.opens))) + ' - ' + hhmm(Math.max(...working.map((p) => p.closes)))
    : 'Nadie trabaja este día';
  const isToday = day === now.day;
  const label = isToday
    ? 'Hoy'
    : new Intl.DateTimeFormat('es-PR', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
        new Date(day + 'T12:00:00Z'),
      );
  const month = new Intl.DateTimeFormat('es-PR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(day + 'T12:00:00Z'),
  );
  const go = (d: string) => basePath + (basePath.includes('?') ? '&' : '?') + 'day=' + encodeURIComponent(d);

  // Ir a la hora actual (o al primer turno) al abrir.
  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const first = visits.length ? Math.min(...visits.map((v) => v.start)) : working[0]?.opens ?? from;
    const focus = isToday ? Math.max(from, now.min - 45) : Math.max(from, first - 30);
    el.scrollTop = (focus - from) * PPM;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day]);

  // Citas que se cruzan (procesos con tiempo libre) se ponen lado a lado.
  const lanes = useMemo(() => {
    const out: Record<string, { lane: number; of: number }> = {};
    for (const p of people) {
      const list = visits.filter((v) => v.staff === p.id).sort((a, b) => a.start - b.start || b.end - a.end);
      let group: { v: CalVisit; lane: number }[] = [];
      let groupEnd = -1;
      const flush = () => {
        const of = Math.max(1, ...group.map((g) => g.lane + 1));
        for (const g of group) out[g.v.id] = { lane: g.lane, of };
        group = [];
      };
      for (const v of list) {
        if (v.start >= groupEnd && group.length) flush();
        const used = group.filter((g) => g.v.end > v.start).map((g) => g.lane);
        let lane = 0;
        while (used.includes(lane)) lane++;
        group.push({ v, lane });
        groupEnd = Math.max(groupEnd, v.end);
      }
      if (group.length) flush();
    }
    return out;
  }, [people, visits]);

  const active = visits.find((v) => v.id === (moving || open));
  const movingVisit = visits.find((v) => v.id === moving);
  const personOf = (id: string) => people.find((p) => p.id === id);

  function pickSlot(staff: string, e: React.MouseEvent<HTMLDivElement>) {
    if (!movingVisit) return;
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
    const min = from + Math.max(0, Math.floor(y / PPM / STEP) * STEP);
    setTarget({ staff, min });
  }

  const cols = Math.max(1, people.length);

  return (
    <section className={css.cal} aria-label="Calendario de citas">
      <div className={css.top}>
        <label className={css.when}>
          <span className={css.whenTitle}>
            {label} <span aria-hidden="true">▾</span>
          </span>
          <small>{range}</small>
          <input
            type="date"
            aria-label="Escoger fecha"
            value={day}
            onChange={(e) => e.target.value && (window.location.href = go(e.target.value))}
          />
        </label>
        <div className={css.topActions}>
          {!isToday && (
            <a className={css.todayBtn} href={go(now.day)}>
              Hoy
            </a>
          )}
        </div>
      </div>

      <div className={css.weekWrap}>
        <a className={css.arrow} href={go(plusDays(monday, -7))} aria-label="Semana anterior">
          ‹
        </a>
        <div className={css.week} role="list" aria-label={month}>
          {week.map((d, i) => {
            const off = !people.some((p) => p.days.includes(dow(d)));
            return (
              <a
                role="listitem"
                key={d}
                href={go(d)}
                className={css.wd}
                data-on={d === day || undefined}
                data-today={d === now.day || undefined}
                data-off={off || undefined}
                aria-current={d === day ? 'date' : undefined}
              >
                <small>{WEEK[i]}</small>
                <b>{Number(d.slice(8))}</b>
              </a>
            );
          })}
        </div>
        <a className={css.arrow} href={go(plusDays(monday, 7))} aria-label="Semana siguiente">
          ›
        </a>
      </div>

      <div className={css.body}>
      {!people.length ? (
        <p className={css.empty}>Añade tu equipo en Equipo para ver el calendario por profesional.</p>
      ) : (
        <div className={css.scroller} ref={gridRef}>
          <div className={css.inner} style={{ gridTemplateColumns: `44px repeat(${cols}, minmax(148px, 1fr))` }}>
            <div className={css.corner} />
            {people.map((p) => {
              const on = p.days.includes(weekday);
              return (
                <div key={p.id} className={css.staffHead}>
                  <span className={css.avatar} style={{ background: p.color }}>
                    {initials(p.name)}
                  </span>
                  <span>
                    <b>{p.name}</b>
                    <small>{on ? pad(p.opens) + '-' + pad(p.closes) : 'Libre hoy'}</small>
                  </span>
                </div>
              );
            })}

            <div className={css.gutter} style={{ height }}>
              {Array.from({ length: rows }, (_, i) => {
                const m = from + i * STEP;
                return (
                  <span key={m} style={{ top: i * ROW }} data-hour={m % 60 === 0 || undefined}>
                    {m % 60 === 0 ? pad(m) : String(m % 60)}
                  </span>
                );
              })}
            </div>

            {people.map((p) => {
              const on = p.days.includes(weekday);
              const before = on ? Math.max(0, (p.opens - from) * PPM) : height;
              const after = on ? Math.max(0, (to - p.closes) * PPM) : 0;
              return (
                <div
                  key={p.id}
                  className={css.col}
                  style={{ height }}
                  data-picking={movingVisit ? 'true' : undefined}
                  onClick={(e) => e.target === e.currentTarget && pickSlot(p.id, e)}
                >
                  {before > 0 && <div className={css.off} style={{ top: 0, height: before }} />}
                  {after > 0 && <div className={css.off} style={{ bottom: 0, height: after }} />}
                  {target && target.staff === p.id && movingVisit && (
                    <div
                      className={css.ghost}
                      style={{
                        top: (target.min - from) * PPM,
                        height: Math.max(ROW, (movingVisit.end - movingVisit.start) * PPM),
                      }}
                    >
                      {hhmm(target.min)}
                    </div>
                  )}
                  {visits
                    .filter((v) => v.staff === p.id)
                    .map((v) => {
                      const [bg, bar] = v.state === 'block' ? ['#eeeeef', '#8e8e93'] : hue(v.service || v.client);
                      const paidAll = v.amount > 0 && v.paid >= v.amount;
                      const ln = lanes[v.id] || { lane: 0, of: 1 };
                      return (
                        <button
                          type="button"
                          key={v.id}
                          className={css.appt}
                          data-state={v.state}
                          data-sel={v.id === (moving || open) || undefined}
                          style={{
                            top: (v.start - from) * PPM + 1,
                            height: Math.max(ROW - 2, (v.end - v.start) * PPM - 2),
                            left: `calc(${(ln.lane / ln.of) * 100}% + 3px)`,
                            width: `calc(${100 / ln.of}% - 6px)`,
                            right: 'auto',
                            background: bg,
                            borderInlineStartColor: bar,
                          }}
                          onClick={() => {
                            if (moving) return;
                            setOpen(open === v.id ? '' : v.id);
                          }}
                          aria-label={`${hhmm(v.start)} a ${hhmm(v.end)}, ${v.client}, ${v.service}, ${STATES[v.state] || v.state}`}
                        >
                          <span className={css.apptTop}>
                            <b>
                              {hhmm(v.start)} - {hhmm(v.end)}
                            </b>
                            <span className={css.icons}>
                              {v.paid > 0 && (
                                <i className={css.ico} data-kind={paidAll ? 'paid' : 'part'} title={paidAll ? 'Pagada' : 'Pago parcial'}>
                                  $
                                </i>
                              )}
                              {(v.state === 'confirmed' || v.state === 'done') && (
                                <i className={css.ico} data-kind={v.state === 'done' ? 'done' : 'ok'} title={STATES[v.state]}>
                                  ✓
                                </i>
                              )}
                              {v.state === 'hold' && (
                                <i className={css.ico} data-kind="hold" title={STATES.hold}>
                                  ⏳
                                </i>
                              )}
                              {v.state === 'absent' && (
                                <i className={css.ico} data-kind="absent" title={STATES.absent}>
                                  !
                                </i>
                              )}
                            </span>
                          </span>
                          <span className={css.apptText}>
                            {v.state === 'block' ? 'Tiempo bloqueado' : v.client + (v.service ? ' • ' + v.service : '')}
                          </span>
                        </button>
                      );
                    })}
                  {isToday && now.min >= from && now.min <= to && (
                    <div className={css.now} style={{ top: (now.min - from) * PPM }} aria-hidden="true" />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {newHref && (
        <a className={css.fab} href={newHref} aria-label="Nueva cita">
          +
        </a>
      )}

      {active && (
        <div className={css.sheet} role="dialog" aria-label="Detalle de la cita">
          <div className={css.sheetHead}>
            <span className={css.sheetBar} style={{ background: personOf(active.staff)?.color }} />
            <div>
              <b>
                {hhmm(active.start)} - {hhmm(active.end)} · {personOf(active.staff)?.name}
              </b>
              <p>{active.state === 'block' ? 'Tiempo bloqueado' : active.client + (active.service ? ' • ' + active.service : '')}</p>
              <small>
                {STATES[active.state] || active.state}
                {active.state !== 'block' && active.amount > 0
                  ? ' · ' + money(active.amount) + (active.paid < active.amount ? ' · Balance ' + money(active.amount - active.paid) : ' · Pagada')
                  : ''}
              </small>
            </div>
            <button
              type="button"
              className={css.close}
              aria-label="Cerrar"
              onClick={() => {
                setOpen('');
                setMoving('');
                setTarget(null);
              }}
            >
              ×
            </button>
          </div>
          {moving ? (
            target ? (
              <form action={agendaAction} className={css.moveForm}>
                <input type="hidden" name="shop" value={shop} />
                <input type="hidden" name="visit" value={active.id} />
                <input type="hidden" name="staff" value={target.staff} />
                <input type="hidden" name="admin" value="1" />
                <input type="hidden" name="op" value="move" />
                <input type="hidden" name="day" value={day} />
                <input type="hidden" name="newDay" value={day} />
                <input type="hidden" name="time" value={pad(target.min)} />
                <p>
                  Mover a <b>{personOf(target.staff)?.name}</b> a las <b>{hhmm(target.min)}</b>
                </p>
                <div className={css.sheetBtns}>
                  <button className={css.primary}>Mover aquí</button>
                  <button type="button" className={css.ghostBtn} onClick={() => setTarget(null)}>
                    Otra hora
                  </button>
                </div>
              </form>
            ) : (
              <div className={css.moveForm}>
                <p>Toca un espacio libre en el calendario para escoger la nueva hora.</p>
                <form action={agendaAction} className={css.otherDay}>
                  <input type="hidden" name="shop" value={shop} />
                  <input type="hidden" name="visit" value={active.id} />
                  <input type="hidden" name="staff" value={active.staff} />
                  <input type="hidden" name="admin" value="1" />
                  <input type="hidden" name="op" value="move" />
                  <input type="hidden" name="day" value={day} />
                  <label>
                    Otro día
                    <input type="date" name="newDay" defaultValue={day} required />
                  </label>
                  <label>
                    Hora
                    <input type="time" name="time" defaultValue={pad(active.start)} required />
                  </label>
                  <button className={css.ghostBtn}>Mover</button>
                </form>
                <button
                  type="button"
                  className={css.linkBtn}
                  onClick={() => {
                    setMoving('');
                    setTarget(null);
                  }}
                >
                  Cancelar cambio
                </button>
              </div>
            )
          ) : (
            <div className={css.sheetBtns}>
              {active.state === 'confirmed' && (
                <button
                  type="button"
                  className={css.primary}
                  onClick={() => {
                    setMoving(active.id);
                    setTarget(null);
                  }}
                >
                  Cambiar hora
                </button>
              )}
              <a className={css.ghostBtn} href={'#cita-' + active.id} onClick={() => setOpen('')}>
                {active.state === 'block' ? 'Ver bloqueo' : 'Cobrar y detalles'}
              </a>
            </div>
          )}
        </div>
      )}
      </div>

      {tabs && tabs.length > 0 && (
        <nav className={css.tabbar} aria-label="Secciones de la agenda">
          {tabs.map((t) => (
            <a key={t.label} href={t.href} aria-current={t.on ? 'page' : undefined} data-on={t.on || undefined}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={t.icon} />
              </svg>
              <span>{t.label}</span>
            </a>
          ))}
        </nav>
      )}

    </section>
  );
}
