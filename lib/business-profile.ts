export function listingWhatsApp(value: string | null | undefined, business: string) {
  const raw = value?.trim();
  if (!raw) return null;
  const link = /^(?:https:\/\/)?wa\.me\/(\d+)\/?(?:[?#].*)?$/i.exec(raw);
  const number = link ? link[1] : /^[+\d().\s-]+$/.test(raw) ? raw.replace(/\D/g, '') : '';
  const international = number.length === 10 && !raw.startsWith('+') && !link ? `1${number}` : number;
  // The separate WhatsApp field is optional. A regular phone number is not evidence of WhatsApp.
  if (!/^[1-9]\d{7,14}$/.test(international) || /^1?0+$/.test(international)) return null;
  const url = new URL(`https://wa.me/${international}`);
  url.searchParams.set('text', `Hola, te encontré en Pichea. Quisiera información sobre ${business}.`);
  return url.toString();
}

type Point = readonly [number, number];
type MapInput = {
  lat?: number | null; lng?: number | null; name: string; town: string;
  address?: string | null; townCenter?: Point | null;
};

export function listingMap({ lat, lng, name, town, address, townCenter }: MapInput) {
  const valid = typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) &&
    Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat !== 0 || lng !== 0);
  const matchesCenter = valid && townCenter && Math.abs(lat - townCenter[0]) < 0.00001 && Math.abs(lng - townCenter[1]) < 0.00001;
  const exact: Point | null = valid && !matchesCenter ? [lat, lng] : null;
  const point = exact ?? townCenter;
  const parts = [address, town].flatMap(s => s?.trim() && !/^(?:pr|puerto rico)$/i.test(s.trim()) ? [s.trim()] : []);
  if (!point && !parts.length) return null;
  const directions = new URL(exact ? 'https://www.google.com/maps/dir/' : 'https://www.google.com/maps/search/');
  directions.searchParams.set('api', '1');
  if (exact) directions.searchParams.set('destination', exact.join(','));
  else directions.searchParams.set('query', [...new Set([name, ...parts, 'Puerto Rico'])].join(', '));
  let embed: string | null = null;
  if (point) {
    const [y, x] = point;
    const delta = exact ? 0.008 : 0.03;
    const map = new URL('https://www.openstreetmap.org/export/embed.html');
    map.searchParams.set('bbox', [Math.max(-180,x-delta),Math.max(-90,y-delta*0.55),Math.min(180,x+delta),Math.min(90,y+delta*0.55)].map(n=>n.toFixed(6)).join(','));
    map.searchParams.set('layer', 'mapnik');
    if (exact) map.searchParams.set('marker', exact.join(','));
    embed = map.toString();
  }
  return { embed, directions: directions.toString(), approximate: !exact, exact };
}
