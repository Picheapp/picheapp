/** Clasificados: atributos declarados por el vendedor, sin inferir datos desconocidos. */
export const VEHICLE_BRANDS = [
  'Acura', 'Audi', 'BMW', 'Buick', 'Cadillac', 'Chevrolet', 'Chrysler', 'Dodge', 'Ford', 'GMC', 'Genesis', 'Honda',
  'Hyundai', 'Infiniti', 'Jeep', 'Kia', 'Land Rover', 'Lexus', 'Lincoln', 'Mazda', 'Mercedes-Benz', 'Mini', 'Mitsubishi',
  'Nissan', 'Porsche', 'RAM', 'Subaru', 'Tesla', 'Toyota', 'Volkswagen', 'Volvo',
] as const;

type Raw = Record<string, string | string[] | undefined>;
type Classified = { category: string; title: string; description?: string | null; price?: number | null; town?: string | null };
type Facts = { brand?: string; year?: number; bedrooms?: number };

export type ClassifiedFilters = { category: string; query: string; town: string; brand: string; year?: number; beds?: number; pmin?: number; pmax?: number };
const text = (x: Raw[string], max = 100) => typeof x === 'string' ? x.trim().slice(0, max) : '';
export const normalized = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const number = (value: string, min: number, max: number, decimals = false) => {
  if (!(decimals ? /^\d+(?:\.\d{1,2})?$/ : /^\d+$/).test(value)) return undefined;
  const n = Number(value);
  return n >= min && n <= max ? n : undefined;
};
export const isPropertyCategory = (category: string) => ['bienes-raices', 'alquiler'].includes(category);
export function normalizeClassifiedFilters(raw: Raw): ClassifiedFilters {
  const category = text(raw.cat, 40);
  const brand = category === 'autos' ? VEHICLE_BRANDS.find(b => normalized(b) === normalized(text(raw.brand, 28))) || '' : '';
  return {
    category, query: text(raw.q, 80), town: text(raw.town, 80), brand,
    year: category === 'autos' ? number(text(raw.year, 4), 1900, new Date().getFullYear() + 2) : undefined,
    beds: isPropertyCategory(category) ? number(text(raw.beds, 2), 0, 20) : undefined,
    pmin: number(text(raw.pmin, 16), 0, 100_000_000, true),
    pmax: number(text(raw.pmax, 16), 0, 100_000_000, true),
  };
}

export function readClassifiedFacts({ category, title, description }: Classified): Facts {
  const details = normalized(description || '');
  const heading = normalized(title);
  if (category === 'autos') {
    // Prefer the declared year. Only infer an unlabeled year from the heading, never the body.
    const namedYear = details.match(/(?:^|\n)\s*(?:ano|year)\s*:\s*((?:19|20)\d\d)\b/)?.[1];
    const headingYear = heading.match(/\b((?:19|20)\d\d)\b(?!\s*(?:millas|mi\b|km\b))/)?.[1];
    const declared = details.match(/(?:^|\n)\s*(?:marca|make)\s*:\s*([^\n]+)/)?.[1];
    const brand = declared
      ? VEHICLE_BRANDS.find(b => normalized(b) === declared.trim())
      : VEHICLE_BRANDS.find(b => {
        const escaped = normalized(b).replace(/[^a-z0-9 ]/g, '[ -]');
        return new RegExp('(?:^|[^a-z])' + escaped + '(?:[^a-z]|$)').test(heading);
      });
    return { brand, year: number(namedYear || headingYear || '', 1900, new Date().getFullYear() + 2) };
  }
  if (isPropertyCategory(category)) {
    const bed = details.match(/(?:^|\n)\s*(?:cuartos|habitaciones|dormitorios|bedrooms)\s*:\s*(\d{1,2})\b/)?.[1]
      || (heading + ' ' + details).match(/\b(\d{1,2})\s*(?:cuartos?|habitaciones?|dormitorios?|bedrooms?|beds?)\b/)?.[1];
    return { bedrooms: number(bed || '', 0, 20) };
  }
  return {};
}

export function matchesClassified(item: Classified, f: ClassifiedFilters) {
  if (f.category && item.category !== f.category) return false;
  if (f.town && normalized(item.town || '') !== normalized(f.town)) return false;
  if (f.query && !normalized(item.title + ' ' + (item.description || '')).includes(normalized(f.query))) return false;
  const price = item.price == null ? null : Number(item.price);
  if (f.pmin !== undefined && (price === null || !Number.isFinite(price) || price < f.pmin)) return false;
  if (f.pmax !== undefined && (price === null || !Number.isFinite(price) || price > f.pmax)) return false;
  if (f.brand || f.year !== undefined || f.beds !== undefined) {
    const fct = readClassifiedFacts(item);
    if (f.brand && fct.brand !== f.brand) return false;
    if (f.year !== undefined && (fct.year === undefined || fct.year < f.year)) return false;
    if (f.beds !== undefined && (fct.bedrooms === undefined || fct.bedrooms < f.beds)) return false;
  }
  return true;
}

export function classifiedFactsText(item: Classified) {
  const { brand, year, bedrooms } = readClassifiedFacts(item);
  if (bedrooms !== undefined) return bedrooms === 0 ? 'Estudio' : bedrooms === 1 ? '1 cuarto' : bedrooms + ' cuartos';
  return [brand, year].filter(Boolean).join(' · ');
}
