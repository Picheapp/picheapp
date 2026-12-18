// Formatos de anuncio, formas de pago y cálculos. Sin acceso a la base de datos:
// lo usan el panel (cliente), el admin y las páginas públicas.

export type FormatKey = 'hero' | 'full' | 'page' | 'home' | 'bar' | 'search' | 'listing';
export type ModelKey = 'day' | 'cpm' | 'cpc' | 'wa' | 'lead';

export type AdFormat = {
  key: FormatKey;
  name: string;
  where: string;
  size: string;
  /** Tamaño recomendado de la imagen. */
  img: string;
  tag?: string;
};

export const FORMATS: AdFormat[] = [
  { key: 'hero', name: 'Slider grande del inicio', where: 'La primera foto grande que se ve al abrir Pichea, rotando con los destacados.', size: 'Grande', img: '1600 × 700', tag: 'Más visto' },
  { key: 'full', name: 'Página completa', where: 'Ocupa toda la pantalla una vez por visita. La persona lo cierra con la X.', size: 'Pantalla completa', img: '1080 × 1350', tag: 'Más impacto' },
  { key: 'page', name: 'Banner de sección', where: 'Arriba de Market, Eventos, Mapa, Ofertas, Pichea TV y las demás secciones.', size: 'Mediano', img: '1600 × 400' },
  { key: 'home', name: 'Tarjeta en el inicio', where: 'Tarjeta patrocinada en el inicio, debajo de las categorías.', size: 'Mediano', img: '1200 × 500' },
  { key: 'bar', name: 'Banner flaquito', where: 'Una franja fina arriba de todas las páginas, con tu mensaje y un botón.', size: 'Delgado', img: 'Sin imagen', tag: 'Más barato' },
  { key: 'search', name: 'Primero en búsquedas', where: 'Sale arriba de los resultados cuando alguien busca tus palabras clave.', size: 'Mediano', img: '1200 × 500' },
  { key: 'listing', name: 'En perfiles de negocios', where: 'Recomendado dentro de la página de otros negocios de tu misma categoría.', size: 'Tarjeta', img: '1200 × 800' },
];

export type AdModel = { key: ModelKey; name: string; unit: string; short: string; desc: string };

export const MODELS: AdModel[] = [
  { key: 'day', name: 'Por día', unit: 'por día', short: 'día', desc: 'Pagas un precio fijo por cada día que sale tu anuncio.' },
  { key: 'cpm', name: 'Por vistas', unit: 'por 1,000 vistas', short: '1,000 vistas', desc: 'Pagas por cada 1,000 veces que la gente ve tu anuncio.' },
  { key: 'cpc', name: 'Por clics', unit: 'por clic', short: 'clic', desc: 'Pagas solo cuando alguien toca tu anuncio y entra a tu página.' },
  { key: 'wa', name: 'Por WhatsApp', unit: 'por chat de WhatsApp', short: 'WhatsApp', desc: 'El botón abre tu WhatsApp. Pagas solo cuando alguien lo toca.' },
  { key: 'lead', name: 'Por clientes (leads)', unit: 'por cliente', short: 'cliente', desc: 'La persona deja su nombre y teléfono. Pagas solo por cada cliente que te llega.' },
];

export type Prices = Record<FormatKey, Record<ModelKey, number>>;

/** Precios de partida (en dólares). El admin los cambia en Admin > Anuncios. */
export const DEFAULT_PRICES: Prices = {
  hero: { day: 10, cpm: 8, cpc: 0.6, wa: 1.25, lead: 4 },
  full: { day: 15, cpm: 15, cpc: 0.75, wa: 1.5, lead: 5 },
  page: { day: 5, cpm: 4, cpc: 0.4, wa: 1, lead: 3 },
  home: { day: 4, cpm: 4, cpc: 0.4, wa: 1, lead: 3 },
  bar: { day: 2, cpm: 2, cpc: 0.3, wa: 0.75, lead: 2.5 },
  search: { day: 4, cpm: 6, cpc: 0.5, wa: 1, lead: 3 },
  listing: { day: 3, cpm: 5, cpc: 0.45, wa: 1, lead: 3 },
};

export const FORMAT_KEYS = FORMATS.map((f) => f.key);
export const MODEL_KEYS = MODELS.map((m) => m.key);

export const isFormat = (v: string): v is FormatKey => (FORMAT_KEYS as string[]).includes(v);
export const isModel = (v: string): v is ModelKey => (MODEL_KEYS as string[]).includes(v);
export const fmt = (k: string | null | undefined) => FORMATS.find((f) => f.key === k) || FORMATS[3];
export const model = (k: string | null | undefined) => MODELS.find((m) => m.key === k) || MODELS[0];

/** Lee los precios guardados por el admin (ajuste ad_prices) encima de los de partida. */
export function parsePrices(raw: string | null | undefined, legacyDay?: string | number | null): Prices {
  const out = JSON.parse(JSON.stringify(DEFAULT_PRICES)) as Prices;
  if (legacyDay && Number(legacyDay) > 0) out.home.day = Number(legacyDay);
  try {
    const p = JSON.parse(raw || '{}') as Partial<Record<string, Partial<Record<string, number>>>>;
    for (const f of FORMAT_KEYS)
      for (const m of MODEL_KEYS) {
        const v = Number(p?.[f]?.[m]);
        if (Number.isFinite(v) && v > 0) out[f][m] = Math.round(v * 100) / 100;
      }
  } catch {
    /* ajuste roto: se usan los de partida */
  }
  return out;
}

/** Formatos que el admin tiene apagados (ajuste ad_off: lista separada por comas). */
export const offFormats = (raw: string | null | undefined) => new Set(String(raw || '').split(',').map((s) => s.trim()).filter(Boolean));

export const MIN_BUDGET = 10;

/** Lo que el negocio recibe por su presupuesto, calculado con el precio. */
export function estimate(m: ModelKey, rate: number, budget: number, days: number) {
  if (m === 'day') return { amount: Math.round(days * rate * 100) / 100, units: days, label: `${days} ${days === 1 ? 'día' : 'días'} sin límite de vistas` };
  const units = rate > 0 ? Math.floor(m === 'cpm' ? (budget / rate) * 1000 : budget / rate) : 0;
  const what = m === 'cpm' ? 'vistas' : m === 'cpc' ? 'clics' : m === 'wa' ? 'chats de WhatsApp' : 'clientes';
  return { amount: budget, units, label: `hasta ${units.toLocaleString('es-PR')} ${what}` };
}

export type AdCounts = { model?: string | null; rate?: number | null; budget: number; views: number; clicks: number; wa_clicks?: number | null; leads?: number | null };

/** Cuánto lleva gastado una campaña según su forma de pago. */
export function spentOf(a: AdCounts) {
  const r = Number(a.rate) || 0;
  switch (a.model) {
    case 'cpm':
      return Math.min(a.budget, (a.views / 1000) * r);
    case 'cpc':
      return Math.min(a.budget, a.clicks * r);
    case 'wa':
      return Math.min(a.budget, (a.wa_clicks || 0) * r);
    case 'lead':
      return Math.min(a.budget, (a.leads || 0) * r);
    default:
      return a.budget;
  }
}

/** True cuando una campaña de pago por resultado ya usó todo su presupuesto. */
export const exhausted = (a: AdCounts) => a.model && a.model !== 'day' ? spentOf(a) >= a.budget - 0.001 : false;

export const CTA_LABEL: Record<string, string> = { visit: 'Ver más', whatsapp: 'WhatsApp', lead: 'Pedir información', call: 'Llamar' };
