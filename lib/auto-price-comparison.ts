/** Pichea's own asking prices, not a valuation or evidence of a reported sale. */
export const AUTO_PRICE_MIN_SELLERS = 10;
export const AUTO_PRICE_WINDOW_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

export type AutoAskingPriceRow = {
  id: string;
  owner_id: string | null;
  category: string;
  status: string;
  title: string;
  description: string | null;
  price: number | null;
  created_at: string;
  photo_url?: string | null;
};
export type AutoPriceComparison = { count: number; median: number; belowPercent: number; days: number };

function normal(s: string) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[\t ]+/g, ' ');
}
const conditions: Record<string,string> = {
  'nuevo': 'new', 'new': 'new',
  'usado como nuevo': 'like-new', 'como nuevo': 'like-new', 'like new': 'like-new',
  'usado excelente': 'excellent', 'excelente': 'excellent', 'excellent': 'excellent',
  'usado muy bueno': 'very-good', 'muy bueno': 'very-good', 'very good': 'very-good',
  'usado bueno': 'good', 'bueno': 'good', 'good': 'good',
};
const aliases = {
  make: ['marca', 'make'],
  model: ['modelo', 'model'],
  trim: ['version', 'trim'],
  year: ['ano', 'year'],
  condition: ['condicion', 'condition'],
  miles: ['millaje', 'millas', 'kilometraje', 'kilometros', 'mileage', 'odometer'],
} as const;
type Attribute = keyof typeof aliases;

function mileage(value: string, label: string) {
  const m = value.match(/^(\d{1,3}(?:,\d{3})+|\d{1,7})\s*(mi|millas?|miles?|km|kilometros?)?\.?$/);
  if (!m) return NaN;
  const kilometers = m[2] ? /^(km|kilometro)/.test(m[2]) : /^kilometro/.test(label);
  return Math.round(Number(m[1].replace(/,/g, '')) * (kilometers ? 0.6213711922 : 1));
}

function photoKey(value?: string | null) {
  try {
    if (!value) return '';
    const url = new URL(value, 'https://picheapp.com');
    return /^https?:$/.test(url.protocol) ? url.origin + url.pathname : '';
  } catch {
    return '';
  }
}

export function readComparableAuto(row: AutoAskingPriceRow, now: number) {
  const date = Date.parse(row.created_at);
  const price = Number(row.price);
  if (!row.id || !row.owner_id || row.category !== 'autos' || row.status !== 'approved' || !Number.isFinite(now)
    || !Number.isFinite(date) || date > now || date < now - AUTO_PRICE_WINDOW_DAYS * DAY_MS
    || !Number.isFinite(price) || price < 1000 || price > 500_000) return null;
  const title = normal(row.title);
  const description = normal(row.description || '');
  // Exclude ambiguous prices, clearly impaired cars, and incomplete seller-entered facts.
  if (/\b(?:salvage|flood|junk|reconstruido|chocado|inundado|para piezas|chatarra|pronto|enganche|down payment|semanal|weekly|per month|por mes|mensual|leasing|lease|renta|alquiler)\b/.test(title + ' ' + description)) return null;

  const fields = new Map<Attribute, string>();
  let miles = NaN;
  for (const line of description.split(/\r?\n/)) {
    const m = line.match(/^\s*([a-z]+)\s*:\s*(.{1,64})$/);
    if (!m) continue;
    const key = (Object.keys(aliases) as Attribute[]).find(k => (aliases[k] as readonly string[]).includes(m[1]));
    if (!key) continue;
    const value = m[2].trim();
    if (key === 'miles') {
      const n = mileage(value, m[1]);
      if (fields.has(key) && n !== miles) return null;
      miles = n;
    } else if (fields.has(key) && fields.get(key) !== value) {
      return null;
    }
    fields.set(key, value);
  }
  const make = fields.get('make') || '';
  const model = fields.get('model') || '';
  const trim = fields.get('trim') || '';
  const yearRaw = fields.get('year') || '';
  const year = Number(yearRaw);
  const condition = conditions[fields.get('condition') || ''];
  const clean = (x: string) => /^[a-z0-9][a-z0-9 +&.-]{0,31}$/.test(x)
    && !/^(?:no|unknown|n.?a|ninguno|desconocid[oa]|sin especificar|no aplica|no se|estandar|standard)$/.test(x);
  if (![make, model, trim].every(clean) || !/^(?:19|20)\d{2}$/.test(yearRaw) || year < 1990
    || year > new Date(now).getUTCFullYear() + 1 || !Object.hasOwn(conditions, fields.get('condition') || '')
    || !condition || !Number.isFinite(miles) || miles < 0 || miles > 350_000) return null;
  const yearsInTitle = title.match(/\b(?:19|20)\d{2}\b(?!\s*(?:millas|mi\b|km\b))/g);
  if (yearsInTitle?.some(x => Number(x) !== year)) return null;
  return {
    id: row.id, seller: row.owner_id, photo: photoKey(row.photo_url),
    price, date, miles, signature: [make, model, trim, year, condition].join('|'),
  };
}

export function autoAskingPriceBench(candidates: readonly AutoAskingPriceRow[], now: number) {
  const groups = new Map<string, NonNullable<ReturnType<typeof readComparableAuto>>[]>();
  for (const row of candidates) {
    const auto = readComparableAuto(row, now);
    if (auto) {
      const group = groups.get(auto.signature) || [];
      group.push(auto);
      groups.set(auto.signature, group);
    }
  }
  for (const group of groups.values()) group.sort((a,b) => b.date - a.date || a.id.localeCompare(b.id));
  return function compare(target: AutoAskingPriceRow): AutoPriceComparison | null {
    const auto = readComparableAuto(target, now);
    if (!auto) return null;
    const sellers = new Set([auto.seller]);
    const ids = new Set([auto.id]);
    const photos = new Set(auto.photo ? [auto.photo] : []);
    const prices: number[] = [];
    const tolerance = Math.max(3_000, Math.min(15_000, Math.floor(auto.miles * .2)));
    for (const peer of groups.get(auto.signature) || []) {
      if (Math.abs(peer.miles - auto.miles) > tolerance || ids.has(peer.id)
        || sellers.has(peer.seller) || (peer.photo && photos.has(peer.photo))) continue;
      ids.add(peer.id);
      sellers.add(peer.seller);
      if (peer.photo) photos.add(peer.photo);
      prices.push(peer.price);
    }
    if (prices.length < AUTO_PRICE_MIN_SELLERS) return null;
    prices.sort((a,b) => a-b);
    const i = Math.floor(prices.length / 2);
    const median = prices.length % 2 ? prices[i] : (prices[i - 1] + prices[i]) / 2;
    // Publish only an appreciable difference; extreme mismatches are too uncertain.
    if (auto.price < median * .55 || auto.price > median * .90) return null;
    return {
      count: prices.length, median, belowPercent: Math.floor(((median - auto.price) * 100) / median),
      days: AUTO_PRICE_WINDOW_DAYS,
    };
  };
}

export function compareAutoAskingPrices(target: AutoAskingPriceRow, candidates: readonly AutoAskingPriceRow[], now: number) {
  return autoAskingPriceBench(candidates, now)(target);
}
