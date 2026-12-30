export const agendaCategory = 'eventos-agenda';
const eventColor = '#5B21B6';
type TownPoint = (town: string) => [number, number] | null;
type NativeEvent = { id: string; title: string; town: string; venue: string; starts_at: string; status: string; photo_url?: string | null };
type EditorialEvent = { slug: string; title: string; town: string; venue: string; startsAt: string; endsAt: string; date: string; time?: string; point?: [number, number]; poster?: string };
export type EventPin = {
  id: string; name: string; type: string; town: string; venue: string;
  lat: number; lng: number; cat: string; color: string; approximate: boolean;
  kind: 'event'; href: string; when: string; photo?: string | null;
};

const calendar = new Intl.DateTimeFormat('es-PR', {
  timeZone: 'America/Puerto_Rico', dateStyle: 'medium', timeStyle: 'short',
});

export function eventPins(native: NativeEvent[], editorial: EditorialEvent[], coords: TownPoint, now = Date.now()): EventPin[] {
  const pins = new Map<string, EventPin>();
  function add(id: string, e: { title: string; town: string; venue: string; point?: [number, number] }, href: string, when: string, photo?: string | null) {
    const exact = e.point && e.point[0] >= 17.8 && e.point[0] <= 18.6 && e.point[1] >= -67.4 && e.point[1] <= -65.1 ? e.point : null;
    const point = exact ?? coords(e.town);
    if (!point || pins.has(id)) return;
    const [lat, lng] = point;
    pins.set(id, {
      id, name: e.title, type: 'Evento', town: e.town, venue: e.venue,
      lat, lng, cat: agendaCategory, color: eventColor, approximate: !exact, kind: 'event', href, when, ...(photo ? {photo} : {}),
    });
  }
  for (const e of native) {
    const start = Date.parse(e.starts_at);
    if (e.status !== 'approved' || !Number.isFinite(start) || start < now ||
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(e.id)) continue;
    add(`event-native:${e.id}`, e, `/eventos/${e.id}`, calendar.format(start), e.photo_url);
  }
  for (const e of editorial) {
    const start = Date.parse(e.startsAt);
    const end = Date.parse(e.endsAt);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= now || end <= start ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.slug)) continue;
    add(`event-editorial:${e.slug}`, e, `/cartelera/${e.slug}`, e.time ? `${e.date} · ${e.time}` : e.date, e.poster);
  }
  return [...pins.values()];
}

export function matchesFilter<T extends { cat: string; kind: string }>(p: T, category: string, openOnly: boolean, isBusinessOpen: (p: T) => boolean) {
  return (!category || p.cat === category) && (!openOnly || p.kind === 'event' || isBusinessOpen(p));
}

export function groupEventPins<T extends { kind: string; lat: number; lng: number }>(pins: T[]): T[][] {
  const group = new Map<string, T[]>();
  const out: T[][] = [];
  for (const p of pins) {
    if (p.kind !== 'event') { out.push([p]); continue; }
    const key = `${p.lat},${p.lng}`;
    let items = group.get(key);
    if (!items) { items = []; group.set(key, items); out.push(items); }
    items.push(p);
  }
  return out;
}
