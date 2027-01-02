// Datos de la página de la tarjeta. Sin dependencias del servidor: lo usan el editor, la vista y las pruebas.
import { cleanLink } from './connect-card.ts';

export type ProfileLink = { id: string; label: string; href: string; featured: boolean; on: boolean };
export type ProfileData = { buttonColor?: string; bio: string; shape: 'round' | 'pill' | 'square'; background: 'light' | 'color' | 'dark'; shine: boolean; hologram?: boolean; wallet: { face: boolean; logo: boolean }; links: ProfileLink[]; capture?: boolean; gallery?: (string | null)[] };
export type Schedule = { days: number[]; start_min: number; end_min: number; slot_min: number };
export const GALLERY_SLOTS = 4;
export const MAX_LINKS = 30, SLOTS = [15, 30, 45, 60, 90, 120];
export const emptyProfile: ProfileData = { bio: '', shape: 'round', background: 'light', shine: true, wallet: { face: true, logo: true }, links: [] };
const one = <T extends string>(v: unknown, all: readonly T[], or: T) => all.includes(v as T) ? v as T : or;
const text = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';

export function cleanProfile(raw: unknown): ProfileData {
  const o = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>, seen = new Set<string>();
  const links = (Array.isArray(o.links) ? o.links : []).slice(0, MAX_LINKS).flatMap((x, i): ProfileLink[] => {
    const href = typeof x?.href === 'string' ? cleanLink(x.href) : null, label = text(x?.label, 60);
    let id = typeof x?.id === 'string' && /^[a-z0-9]{1,12}$/.test(x.id) ? x.id : 'l' + i;
    if (!href || !label) return [];
    while (seen.has(id)) id = (id + 'x' + i).slice(-12);
    seen.add(id);
    return [{ id, label, href, featured: x.featured === true, on: x.on !== false }];
  });
  return { ...(typeof o.buttonColor === "string" && /^#[a-f0-9]{6}$/i.test(o.buttonColor) ? { buttonColor: o.buttonColor } : {}), bio: text(o.bio, 200), shape: one(o.shape, ['round', 'pill', 'square'], 'round'), background: one(o.background, ['light', 'color', 'dark'], 'light'), shine: o.shine !== false, ...(o.hologram === true ? { hologram: true } : {}), wallet: { face: (o.wallet as { face?: unknown } | undefined)?.face !== false, logo: (o.wallet as { logo?: unknown } | undefined)?.logo !== false }, links, capture: o.capture === true, gallery: (Array.isArray(o.gallery) ? o.gallery : []).slice(0,GALLERY_SLOTS).map(v => typeof v === 'string' && /^connect-brand\/[a-z0-9_\-]+\/[a-f0-9-]{36}\.(png|jpg)$/i.test(v) ? v : null) };
}

const networks: [RegExp, string][] = [[/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'], [/(^|\.)(wa\.me|whatsapp\.com)$/, 'WhatsApp'], [/(^|\.)instagram\.com$/, 'Instagram'], [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, 'Facebook'], [/(^|\.)tiktok\.com$/, 'TikTok'], [/(^|\.)linkedin\.com$/, 'LinkedIn'],
  [/(^|\.)(x\.com|twitter\.com)$/, 'X'], [/(^|\.)threads\.(net|com)$/, 'Threads'], [/(^|\.)pinterest\.com$/, 'Pinterest'], [/(^|\.)snapchat\.com$/, 'Snapchat'], [/^open\.spotify\.com$/, 'Spotify']];
export function network(href: string) {
  try { const host = new URL(href).hostname; return networks.find(([re]) => re.test(host))?.[1] ?? null; } catch { return null; }
}
export function youtubeId(href: string) {
  try {
    const u = new URL(href), h = u.hostname.replace(/^(www|m)\./, '');
    const id = h === 'youtu.be' ? u.pathname.slice(1) : h === 'youtube.com' ? u.searchParams.get('v') ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1] : null;
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}

// Puerto Rico está en UTC-4 todo el año.
const OFFSET = 4 * 3_600_000, DAY = 86_400_000;
export const slotDate = (day: string, min: number) => new Date(Date.parse(day + 'T00:00:00Z') + OFFSET + min * 60_000);
export const clock = (min: number) => { const h = Math.floor(min / 60); return (h % 12 || 12) + ':' + String(min % 60).padStart(2, '0') + (h < 12 ? ' a. m.' : ' p. m.'); };
export function openSlots(s: Schedule, taken: { starts_at: string; minutes: number }[], now = Date.now(), ahead = 60) {
  const busy = taken.map(t => [Date.parse(t.starts_at), Date.parse(t.starts_at) + t.minutes * 60_000]), out: Record<string, number[]> = {};
  const first = Math.floor((now - OFFSET) / DAY) * DAY;
  for (let d = 0; d <= ahead; d++) {
    const date = new Date(first + d * DAY), day = date.toISOString().slice(0, 10), free: number[] = [];
    if (!s.days.includes(date.getUTCDay())) continue;
    for (let m = s.start_min; m + s.slot_min <= s.end_min; m += s.slot_min) {
      const a = slotDate(day, m).getTime(), b = a + s.slot_min * 60_000;
      if (a >= now + 3_660_000 && !busy.some(([x, y]) => a < y && b > x)) free.push(m);
    }
    if (free.length) out[day] = free;
  }
  return out;
}
