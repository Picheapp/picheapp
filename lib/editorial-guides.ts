export const guidePaths = {
  weekend: '/guias/eventos-este-fin-de-semana',
  restaurants: '/guias/restaurantes-san-juan',
  caguas: '/guias/restaurantes-caguas',
} as const;

const localDate = new Intl.DateTimeFormat('es-PR', {
  timeZone: 'America/Puerto_Rico', day: 'numeric', month: 'long', year: 'numeric',
});

export function weekendLabel(friday: string, mondayExclusive: string) {
  return localDate.formatRange(new Date(friday), new Date(Date.parse(mondayExclusive) - 1));
}

type Restaurant = {
  id: string; name: string; town: string; category: string;
  status?: string; verified?: boolean; photo_url?: string | null;
};
const sanJuan = /^(?:san juan(?:(?:\s*[-·,(]|$).*)?|viejo san juan|old san juan|hato rey|santurce|condado|rio piedras|cupey|puerto nuevo)$/;
const townText = (town: string) => town.trim().normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function restaurantGuideItems<T extends Restaurant>(rows: T[], max = 12) {
  const unique = new Set<string>();
  return rows.filter(row => {
    if (row.category !== 'restaurantes' || (row.status && row.status !== 'approved') ||
        !sanJuan.test(townText(row.town)) || unique.has(row.id)) return false;
    unique.add(row.id);
    return true;
  }).sort((a, b) => Number(Boolean(b.verified)) - Number(Boolean(a.verified)) ||
    Number(Boolean(b.photo_url)) - Number(Boolean(a.photo_url)) || a.name.localeCompare(b.name, 'es-PR'))
    .slice(0, max);
}

/** Reuse only directory uploads from Pichea's configured listing-photo bucket. */
export function verifiedGuidePhoto(raw: string | null | undefined, storageUrl: string) {
  if (!raw || !storageUrl) return null;
  try {
    const url = new URL(raw);
    const origin = new URL(storageUrl);
    const folder = '/storage/v1/object/public/listing-photos/';
    if (url.protocol !== 'https:' || url.origin !== origin.origin || url.username || url.password ||
        !url.pathname.startsWith(folder) || url.pathname === folder) return null;
    return url.origin + url.pathname;
  } catch {
    return null;
  }
}

const caguas = /^caguas(?:\s*,\s*(?:pr|puerto rico))?$/;

export function caguasGuideItems<T extends Restaurant>(rows: T[], storageUrl: string, max = 12) {
  const seen = new Set<string>();
  return rows.filter(row => {
    if (row.category !== 'restaurantes' || row.status !== 'approved' ||
        !caguas.test(townText(row.town)) || seen.has(row.id)) return false;
    seen.add(row.id);
    return true;
  }).map(row => ({ ...row, photo_url: verifiedGuidePhoto(row.photo_url, storageUrl) }))
    .sort((a, b) => Number(Boolean(b.photo_url)) - Number(Boolean(a.photo_url)) ||
      Number(Boolean(b.verified)) - Number(Boolean(a.verified)) || a.name.localeCompare(b.name, 'es-PR'))
    .slice(0, max);
}
