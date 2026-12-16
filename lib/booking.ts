export type BookingMode = 'day' | 'slot' | 'range';

export const MODE_LABEL: Record<BookingMode, string> = {
  day: 'Por día (restaurantes, tours, eventos)',
  slot: 'Por hora / cita (barberos, doctores, clases)',
  range: 'Por noches / días (alquileres, botes, autos)',
};

/** Horas disponibles, ej. ["09:00","10:00",…] */
export function makeSlots(open: number, close: number, minutes: number): string[] {
  const out: string[] = [];
  const step = Math.max(15, Math.min(240, minutes || 60));
  for (let t = open * 60; t + step <= close * 60; t += step) {
    out.push(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
  }
  return out;
}

export function fmtSlot(s: string) {
  const [h, m] = s.split(':').map(Number);
  const ap = h >= 12 ? 'pm' : 'am';
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')}${ap}`;
}

export function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Precio de un rango: viernes y sábado usan precio de fin de semana si existe. */
export function rangePrice(start: string, nights: number, day: number | null, weekend: number | null) {
  if (!day) return null;
  let total = 0;
  for (let i = 0; i < nights; i++) {
    const dow = new Date(`${addDays(start, i)}T12:00:00Z`).getUTCDay();
    total += (dow === 5 || dow === 6) && weekend ? weekend : day;
  }
  return Math.round(total * 100) / 100;
}

/** ¿Cae esta hora dentro del horario de ese día? week[d] = [abre, cierra] | null. */
export function slotInHours(day: [string, string] | null | undefined, slot: string, minutes: number) {
  if (!day) return false;
  const m = (t: string) => {
    const [h, mm] = t.split(':').map(Number);
    return h * 60 + (mm || 0);
  };
  const open = m(day[0]);
  let close = m(day[1]);
  if (close <= open) close = 24 * 60; // pasa de medianoche: permite hasta las 12
  const s = m(slot);
  return s >= open && s + Math.max(15, minutes || 60) <= close;
}
