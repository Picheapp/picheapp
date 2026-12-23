export type Staff = {
  id: string;
  name: string;
  email: string;
  color: string;
  days: number[];
  opens: number;
  closes: number;
  commission: number;
  active: boolean;
};
export type Service = {
  id: string;
  name: string;
  price: number;
  deposit: number;
  duration: number;
  buffer: number;
  gap: number;
  offset_min: number;
  extra: boolean;
  consent: string;
  question: string;
  active: boolean;
  staff: string[];
};
export class Rule extends Error {}
export function check(v: unknown, msg = 'Revisa los datos del formulario.'): asserts v {
  if (!v) throw new Rule(msg);
}
export const money = (v: number) => '$' + (v / 100).toFixed(2);
export function local(d: Date | string) {
  return new Date(+new Date(d) - 14400000).toISOString().slice(0, 16);
}
export function dayPlus(day: string, n: number) {
  const d = new Date(day + 'T12:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function at(day: string, time: string) {
  const d = new Date(day + 'T' + time + ':00-04:00');
  check(
    /^\d{4}-\d\d-\d\d$/.test(day) &&
      /^\d\d:\d\d$/.test(time) &&
      Number.isFinite(+d) &&
      local(d) === day + 'T' + time,
    'Fecha inválida.',
  );
  return d;
}
export function minutes(t: string) {
  at('2026-01-01', t);
  return Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
}
export const clock = (n: number) =>
  [Math.floor(n / 60), n % 60].map((x) => String(x).padStart(2, '0')).join(':');
export const plus = (d: Date, m: number) => new Date(+d + m * 60000);
export function schedule(start: Date, person: Staff, items: Service[]) {
  check(
    person.active &&
      items.length > 0 &&
      items.length <= 12 &&
      !items[0].extra &&
      new Set(items.map((x) => x.id)).size === items.length,
    'Selecciona un servicio principal.',
  );
  const l = local(start),
    m = minutes(l.slice(11));
  check(
    person.days.includes(new Date(l.slice(0, 10) + 'T12:00Z').getUTCDay()) && m >= person.opens,
    'Fuera del turno.',
  );
  let duration = 0,
    amount = 0,
    deposit = 0;
  const ranges: string[] = [],
    intervals: [number, number][] = [];
  const segment = (a: number, b: number) => {
    intervals.push([+plus(start, a), +plus(start, b)]);
    ranges.push('["' + plus(start, a).toISOString() + '","' + plus(start, b).toISOString() + '")');
  };
  for (const i of items) {
    check(
      i.active && (!i.staff.length || i.staff.includes(person.id)),
      'El servicio no está disponible con este profesional.',
    );
    check(i.duration > 0 && i.buffer >= 0 && i.price >= i.deposit && i.deposit >= 0 && i.gap >= 0);
    if (i.gap) {
      check(
        i.offset_min > 0 && i.offset_min + i.gap < i.duration,
        'El procesamiento debe quedar dentro del servicio.',
      );
      segment(duration, duration + i.offset_min);
    }
    const end = duration + i.duration + i.buffer;
    segment(duration + (i.gap ? i.offset_min + i.gap : 0), end);
    duration = end;
    amount += i.price;
    deposit += i.deposit;
  }
  check(m + duration <= person.closes, 'La cita termina fuera del turno.');
  check(amount <= 99999999 && (!deposit || deposit >= 50));
  return {
    busy: '{' + ranges.join(',') + '}',
    finish: plus(start, duration),
    amount,
    deposit,
    duration,
    intervals,
  };
}
export function contacts(input: string) {
  const rows = input
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r?\n/);
  check(
    rows.length <= 501 && rows.shift()?.trim().toLowerCase() === 'nombre,email,telefono',
    'Usa el encabezado nombre,email,telefono y hasta 500 filas.',
  );
  return rows.map((row) => {
    const fields: string[] = [];
    let value = '',
      quoted = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '"') {
        if (quoted && row[i + 1] === '"') {
          value += '"';
          i++;
        } else quoted = !quoted;
      } else if (ch === ',' && !quoted) {
        fields.push(value.trim());
        value = '';
      } else value += ch;
    }
    fields.push(value.trim());
    const [name, email, phone] = fields;
    check(
      !quoted &&
        fields.length === 3 &&
        name.length &&
        name.length <= 120 &&
        email.length < 255 &&
        /^\S+@\S+\.\S+$/.test(email) &&
        phone.length <= 32,
      'Hay una fila inválida en el CSV.',
    );
    return { name, email: email.toLowerCase(), phone };
  });
}
