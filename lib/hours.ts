/**
 * Horario semanal de un negocio y estado "Abierto ahora".
 * Semana = 7 entradas (0 = domingo … 6 = sábado). Cada día es null (cerrado)
 * o [abre, cierra] en "HH:MM". Si cierra <= abre, el horario pasa de medianoche.
 */
export type Day = [string, string] | null;
export type Week = Day[];

export const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const DAY_SHORT = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
/** Orden en que se muestra la semana: lunes primero. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const TZ = 'America/Puerto_Rico';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
};
const pad = (n: number) => String(n).padStart(2, '0');
const fromMin = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

/** Valida y limpia una semana que viene de la base de datos o de un formulario. */
export function cleanWeek(raw: unknown): Week | null {
  if (!Array.isArray(raw) || raw.length !== 7) return null;
  const ok = (t: unknown) => typeof t === 'string' && /^([01]\d|2[0-4]):[0-5]\d$/.test(t);
  const week = raw.map((d) => (Array.isArray(d) && d.length === 2 && ok(d[0]) && ok(d[1]) ? ([d[0], d[1]] as [string, string]) : null));
  return week.some(Boolean) ? week : null;
}

const DAY_WORDS: [RegExp, number][] = [
  [/^(lunes|lun|lu|l|mon|monday)$/, 1],
  [/^(martes|mar|ma|tue|tues|tuesday)$/, 2],
  [/^(miercoles|mie|mi|x|wed|wednesday)$/, 3],
  [/^(jueves|jue|ju|j|thu|thur|thurs|thursday)$/, 4],
  [/^(viernes|vie|vi|v|fri|friday)$/, 5],
  [/^(sabado|sab|sa|s|sat|saturday)$/, 6],
  [/^(domingo|dom|do|d|sun|sunday)$/, 0],
];
const dayOf = (w: string) => DAY_WORDS.find(([re]) => re.test(w))?.[1];

function parseTime(h: string, m: string | undefined, ap: string | undefined, fallbackPm: boolean): number | null {
  let hour = Number(h);
  const min = m ? Number(m) : 0;
  if (hour > 24 || min > 59) return null;
  const a = ap ? ap.replace(/[.\s]/g, '') : '';
  if (a.startsWith('p') && hour < 12) hour += 12;
  if (a.startsWith('a') && hour === 12) hour = 0;
  if (!a && fallbackPm && hour < 12) hour += 12;
  return hour * 60 + min;
}

/**
 * Lee horarios escritos a mano, como "Lun–Vie 9am–6pm", "Sábado 10:00 a 16:00",
 * "Todos los días 11am-10pm", "Domingo cerrado" o "Abierto 24 horas".
 * Devuelve null si no entiende el texto.
 */
export function parseHoursText(text: string | null | undefined): Week | null {
  if (!text) return null;
  const week: (Day | undefined)[] = [undefined, undefined, undefined, undefined, undefined, undefined, undefined];
  let understood = false;
  const segments = norm(text).split(/\n|;|\||•/).map((s) => s.trim()).filter(Boolean);
  for (const seg of segments) {
    const allWeek = /(todos los dias|diario|7 dias|lunes a domingo|lun(es)?\s*[-–a]\s*dom(ingo)?|everyday|daily)/.test(seg);
    let days: number[] = [];
    if (allWeek) days = [0, 1, 2, 3, 4, 5, 6];
    else {
      const head = seg.split(/\d/)[0];
      const range = head.match(/([a-z]+)\.?\s*(?:-|–|—|a|to|al)\s*([a-z]+)/);
      if (range && dayOf(range[1]) !== undefined && dayOf(range[2]) !== undefined) {
        let d = dayOf(range[1])!;
        const end = dayOf(range[2])!;
        for (let i = 0; i < 7; i++) {
          days.push(d);
          if (d === end) break;
          d = (d + 1) % 7;
        }
      } else {
        for (const w of head.split(/[^a-z]+/)) {
          const d = dayOf(w);
          if (d !== undefined && !days.includes(d)) days.push(d);
        }
      }
    }
    if (!days.length && /24\s*(h|horas|hours)/.test(seg)) days = [0, 1, 2, 3, 4, 5, 6];
    if (!days.length) continue;

    if (/cerrad|closed/.test(seg)) {
      for (const d of days) week[d] = null;
      understood = true;
      continue;
    }
    if (/24\s*(h|horas|hours)/.test(seg)) {
      for (const d of days) week[d] = ['00:00', '24:00'];
      understood = true;
      continue;
    }
    const t = seg.match(/(\d{1,2})(?::(\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?)?\s*(?:-|–|—|a|to|hasta)\s*(\d{1,2})(?::(\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?)?/);
    if (!t) continue;
    const open = parseTime(t[1], t[2], t[3], false);
    let close = parseTime(t[4], t[5], t[6] || (t[3] && t[3].startsWith('p') ? t[3] : undefined), !t[6] && !t[3] && Number(t[4]) < Number(t[1]));
    if (open === null || close === null) continue;
    if (close === 0) close = 24 * 60;
    for (const d of days) week[d] = [fromMin(open), fromMin(Math.min(close, 24 * 60))];
    understood = true;
  }
  if (!understood) return null;
  return week.map((d) => d ?? null);
}

/** Semana del negocio: la guardada en el formulario, o la que se entiende del texto. */
export function weekOf(l: { week_hours?: unknown; hours?: string | null }): Week | null {
  return cleanWeek(l.week_hours) ?? parseHoursText(l.hours);
}

/** Día de la semana y minuto del día en Puerto Rico. */
export function nowInPR(date = new Date()): { day: number; min: number } {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value || '';
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  return { day, min: Number(get('hour')) * 60 + Number(get('minute')) };
}

/** "6 PM", "6:30 PM", "12 AM". */
export function fmtTime(hhmm: string): string {
  let min = toMin(hhmm);
  if (min >= 24 * 60) min -= 24 * 60;
  const h = Math.floor(min / 60);
  const m = min % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m ? `:${pad(m)}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
}

export type OpenState = { open: boolean; label: string };

export function openState(week: Week | null, date = new Date()): OpenState | null {
  if (!week) return null;
  const { day, min } = nowInPR(date);
  const today = week[day];
  if (today && today[0] === '00:00' && today[1] === '24:00') return { open: true, label: 'Abierto 24 horas' };
  // Horario de ayer que pasa de medianoche
  const prev = week[(day + 6) % 7];
  if (prev && toMin(prev[1]) <= toMin(prev[0]) && min < toMin(prev[1])) return { open: true, label: `Abierto · cierra ${fmtTime(prev[1])}` };
  if (today) {
    const o = toMin(today[0]);
    const c = toMin(today[1]);
    const overnight = c <= o;
    if (min >= o && (overnight || min < c)) return { open: true, label: `Abierto · cierra ${fmtTime(today[1])}` };
    if (min < o) return { open: false, label: `Cerrado · abre ${fmtTime(today[0])}` };
  }
  for (let i = 1; i <= 7; i++) {
    const d = (day + i) % 7;
    const h = week[d];
    if (h) return { open: false, label: `Cerrado · abre ${i === 1 ? 'mañana' : DAY_SHORT[d]} ${fmtTime(h[0])}` };
  }
  return { open: false, label: 'Cerrado' };
}

/** Texto corto de la semana para mostrar: "Lunes 9 AM – 6 PM". */
export function weekLines(week: Week): { day: string; text: string; today: boolean }[] {
  const { day } = nowInPR();
  return WEEK_ORDER.map((d) => {
    const h = week[d];
    const text = !h ? 'Cerrado' : h[0] === '00:00' && h[1] === '24:00' ? 'Abierto 24 horas' : `${fmtTime(h[0])} – ${fmtTime(h[1])}`;
    return { day: DAY_NAMES[d], text, today: d === day };
  });
}
