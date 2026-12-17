// Pure reporting helpers shared by the server report and tests.
export type Period = 7 | 30 | 90;
export const PERIODS: Period[] = [7, 30, 90];
export const number = (v: unknown): number => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};
export function parsePeriod(value: unknown): Period {
  return value === '7' || value === 7 ? 7 : value === '90' || value === 90 ? 90 : 30;
}
// Puerto Rico observes AST (UTC−04) throughout the year.
export function prDay(value: Date | string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Puerto_Rico', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
}
export function reportingWindow(days: Period, now = new Date()) {
  const anchor = new Date(prDay(now) + 'T04:00:00Z');
  const dates = Array.from({ length: days }, (_, i) => new Date(anchor.getTime() - (days - 1 - i) * 864e5).toISOString().slice(0,10));
  return { dates, start: dates[0] + 'T04:00:00Z', end: new Date(anchor.getTime() + 864e5).toISOString() };
}
export function dailyCounts(dates: string[], rows: { created_at: string }[]) {
  const counts = new Map(dates.map(day => [day,0]));
  for (const row of rows) {
    if (!row.created_at || !Number.isFinite(Date.parse(row.created_at))) continue;
    const day = prDay(row.created_at);
    if (counts.has(day)) counts.set(day, (counts.get(day) || 0) + 1);
  }
  return dates.map(date => ({date, value: counts.get(date) || 0}));
}
export type CatalogRow = { id: string; name: string; category: string | null; town: string | null; status: string; bookable: boolean; booking_mode: string | null; lat: number | null; lng: number | null; views: number | null; clicks: number | null; claimed: boolean; verified: boolean; photo_url: string | null };
export function inPR(lat: unknown, lng: unknown): boolean {
  return typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) && lat >= 17.5 && lat <= 18.7 && lng >= -68 && lng <= -65;
}
export function listingKind(l: Pick<CatalogRow, 'category' | 'booking_mode' | 'bookable'>): string {
  if (l.booking_mode === 'range') return 'Hospedajes / estadías';
  if (l.category === 'alquileres' || l.category === 'botes') return 'Alquileres / actividades';
  if (l.category === 'restaurantes' || l.category === 'vida-nocturna') return 'Mesas / restaurantes';
  if (l.booking_mode === 'slot') return 'Citas / servicios';
  return 'Directorio';
}
export function summarizeCatalog(rows: CatalogRow[]) {
  const published = rows.filter(l => l.status === 'approved');
  const categories = new Map<string, number>();
  for (const l of published) categories.set(l.category || 'sin-categoria', (categories.get(l.category || 'sin-categoria') || 0) + 1);
  return {
    total: rows.length, published: published.length,
    pending: rows.filter(l => l.status === 'pending').length,
    verified: published.filter(l => l.verified).length,
    claimed: published.filter(l => l.claimed).length,
    bookable: published.filter(l => l.bookable).length,
    withCoords: published.filter(l => inPR(l.lat,l.lng)).length,
    withPhoto: published.filter(l => !!l.photo_url).length,
    views: published.reduce((n,l) => n + number(l.views),0),
    clicks: published.reduce((n,l) => n + number(l.clicks),0),
    rentals: published.filter(l => l.category === 'alquileres' || l.category === 'botes' || l.booking_mode === 'range').length,
    bookableTables: published.filter(l => l.bookable && listingKind(l) === 'Mesas / restaurantes').length,
    bookableServices: published.filter(l => l.bookable && listingKind(l) === 'Citas / servicios').length,
    categories: [...categories.entries()].sort((a,b) => b[1]-a[1]).map(([name,count]) => ({name,count})),
  };
}
export function sumPaidPayments(rows: { status: string; currency: string | null; amount: unknown }[]) {
  const paid = rows.filter(p => p.status === 'paid' && p.currency?.toUpperCase() === 'USD');
  return paid.reduce((n,p) => n + Math.round(number(p.amount)*100),0)/100;
}
export function csvField(value: unknown) {
  let s = String(value ?? '');
  // Protect spreadsheet users from formula injection, including leading whitespace.
  if (typeof value === 'string' && /^[\s]*[=+\-@]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g,'""') + '"';
}
