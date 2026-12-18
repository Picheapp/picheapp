// Pichea AI para negocios: edita la página del negocio (no crea posts ni anuncios).
import { cleanWeek, weekLines, type Week } from '@/lib/hours';

export type EditField = { key: string; label: string; max: number; kind?: 'text' | 'long' | 'url' | 'phone' | 'money' | 'week' };

/** Campos que Pichea AI puede proponer cambiar. Todo lo demás queda igual. */
export const EDIT_FIELDS: EditField[] = [
  { key: 'name', label: 'Nombre', max: 120 },
  { key: 'about', label: 'Descripción', max: 2000, kind: 'long' },
  { key: 'address', label: 'Dirección', max: 200 },
  { key: 'town', label: 'Pueblo', max: 80 },
  { key: 'phone', label: 'Teléfono', max: 30, kind: 'phone' },
  { key: 'whatsapp', label: 'WhatsApp', max: 30, kind: 'phone' },
  { key: 'website', label: 'Página web', max: 200, kind: 'url' },
  { key: 'instagram', label: 'Instagram', max: 200, kind: 'url' },
  { key: 'facebook', label: 'Facebook', max: 200, kind: 'url' },
  { key: 'tiktok', label: 'TikTok', max: 200, kind: 'url' },
  { key: 'price_from', label: 'Precio desde', max: 10, kind: 'money' },
  { key: 'week_hours', label: 'Horario', max: 0, kind: 'week' },
];
export const EDIT_KEYS = EDIT_FIELDS.map((f) => f.key);
export const SELECT_EDIT = 'id,name,about,address,town,phone,whatsapp,website,instagram,facebook,tiktok,price_from,week_hours,hours,photo_url,gallery';

/** Limpia un valor propuesto. Devuelve undefined si no es válido. */
export function cleanValue(key: string, v: unknown): unknown {
  const f = EDIT_FIELDS.find((x) => x.key === key);
  if (!f) return undefined;
  if (f.kind === 'week') return cleanWeek(v) ?? undefined;
  if (v === null || v === '') return key === 'name' ? undefined : null;
  if (f.kind === 'money') {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 && n < 100000 ? Math.round(n * 100) / 100 : undefined;
  }
  const s = String(v).replace(/[<>]/g, '').trim().slice(0, f.max);
  if (!s) return key === 'name' ? undefined : null;
  if (f.kind === 'url') {
    const handle = s.replace(/^@/, '');
    const base = key === 'instagram' ? 'instagram.com/' : key === 'tiktok' ? 'tiktok.com/@' : key === 'facebook' ? 'facebook.com/' : '';
    const u = /^https?:\/\//i.test(s) ? s.replace(/^http:/i, 'https:') : /\./.test(handle) ? `https://${handle}` : `https://${base}${handle}`;
    return /^https:\/\/[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(u) ? u : undefined;
  }
  if (f.kind === 'phone') return /^[+\d\s().-]{7,30}$/.test(s) ? s : undefined;
  return s;
}

/** Texto del horario a partir de la semana (para la columna hours). */
export const hoursText = (w: Week) => weekLines(w).map((x) => `${x.day}: ${x.text}`).join('\n');

/** Cómo se ve un valor para el dueño. */
export function showValue(key: string, v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (key === 'week_hours') {
    const w = cleanWeek(v);
    return w ? hoursText(w) : '—';
  }
  if (key === 'price_from') return `$${v}`;
  return String(v);
}

/** Las fotos del negocio en orden: la portada primero y luego la galería, sin repetir. */
export function photosOf(l: { photo_url?: string | null; gallery?: string[] | null }): string[] {
  const all = [l.photo_url, ...(l.gallery || [])].filter((x): x is string => Boolean(x));
  return [...new Set(all)].slice(0, 13);
}
