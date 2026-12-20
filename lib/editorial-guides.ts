export const guidePaths = {
  weekend: '/guias/eventos-este-fin-de-semana',
  restaurants: '/guias/restaurantes-san-juan',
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
