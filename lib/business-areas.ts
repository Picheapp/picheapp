// Herramientas que cada negocio escoge al publicarse en Pichea ("¿Qué quieres hacer?").
// Cada una prende sus secciones en el panel. Sin escoger nada, el panel funciona como antes.
import { isFieldService, isRestaurant } from './fsm.ts';

export const AREAS = [
  { key: 'servicio', label: 'Servicio en campo', desc: 'Trabajos en casa del cliente, técnicos, rutas, cotizaciones y facturas.', pro: true, tabs: ['servicio'] },
  { key: 'restaurante', label: 'Restaurante', desc: 'Salón y mesas, menú, cocina, pedidos y entrega propia.', tabs: ['restaurante', 'mesas'] },
  { key: 'citas', label: 'Citas y reservas (Booking Pro)', desc: 'Agenda con horarios, servicios y equipo; tus clientes reservan solos.', tabs: ['reservas'] },
  { key: 'connect', label: 'Tarjeta digital (Connect)', desc: 'Tarjetas de presentación digitales con QR y Wallet para tu equipo.', tabs: ['connect'] },
  { key: 'ofertas', label: 'Ofertas y cupones', desc: 'Promociones pagadas y cupones con QR que dan puntos.', tabs: ['ofertas', 'cupones'] },
  { key: 'servicios', label: 'Vender servicios', desc: 'Tus servicios con precio, portafolio de trabajos y facturas.', tabs: ['portafolio'] },
  { key: 'productos', label: 'Vender productos (Tienda)', desc: 'Catálogo con fotos y precios, pedidos para recoger o entregar.', tabs: ['tienda'] },
  { key: 'eventos', label: 'Eventos y boletos', desc: 'Fiestas, talleres o actividades con boletos QR.', tabs: ['eventos'] },
  { key: 'market', label: 'Vender en Market', desc: 'Artículos sueltos, carros o casas en el Market de Pichea.', tabs: [] as string[] },
] as const;

export type AreaKey = (typeof AREAS)[number]['key'];
const KEYS = AREAS.map((a) => a.key) as readonly string[];

/** Pestañas del panel que dependen de una herramienta. Las demás salen siempre. */
export const AREA_TABS = new Set<string>(AREAS.flatMap((a) => [...a.tabs]));

export function cleanAreas(raw: unknown): AreaKey[] {
  const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : [];
  return [...new Set(list.map((x) => String(x).trim()).filter((x) => KEYS.includes(x)))] as AreaKey[];
}

/** Lo que le sugerimos marcar según la categoría que escogió. */
export function suggestAreas(l: { category?: string | null; type?: string | null; name?: string | null; bookable?: boolean | null }): AreaKey[] {
  const out: AreaKey[] = [];
  if (isFieldService(l)) out.push('servicio', 'servicios');
  else if (isRestaurant(l)) out.push('restaurante', 'productos');
  if (l.bookable || ['barberias', 'belleza', 'barbero', 'masajes', 'salud', 'clases', 'entrenador', 'gimnasios', 'alquileres', 'botes'].includes(String(l.category || ''))) out.push('citas');
  if (['compras', 'supermercados', 'farmacias'].includes(String(l.category || ''))) out.push('productos');
  if (l.category === 'eventos' || l.category === 'vida-nocturna') out.push('eventos');
  out.push('ofertas');
  return [...new Set(out)];
}

type L = { category?: string | null; type?: string | null; name?: string | null; modules?: string[] | null };

/** Qué pestañas del panel se ven. Si ningún negocio escogió herramientas, se adivina por la categoría (como antes). */
export function visibleAreaTabs(listings: L[]): { chosen: boolean; tabs: Set<string>; fieldService: boolean; restaurant: boolean } {
  const chosen = listings.some((l) => Array.isArray(l.modules) && l.modules.length > 0);
  if (!chosen) {
    const field = listings.filter(isFieldService).length;
    const restaurant = !(listings.length > 0 && field === listings.length);
    const tabs = new Set([...AREA_TABS].filter((t) => (t === 'servicio' ? field > 0 : t === 'restaurante' || t === 'mesas' ? restaurant : true)));
    return { chosen, tabs, fieldService: field > 0, restaurant };
  }
  const areas = new Set<string>();
  for (const l of listings) {
    // Un negocio sin escoger usa la sugerencia de su categoría.
    const mine = Array.isArray(l.modules) && l.modules.length ? cleanAreas(l.modules) : suggestAreas(l);
    mine.forEach((a) => areas.add(a));
  }
  const tabs = new Set(AREAS.filter((a) => areas.has(a.key)).flatMap((a) => [...a.tabs]));
  return { chosen, tabs, fieldService: areas.has('servicio'), restaurant: areas.has('restaurante') };
}

/** Quita del menú las pestañas de herramientas que el negocio no usa. */
export function filterTabsByAreas<T extends { key: string }>(tabs: T[], visible: { tabs: Set<string> }): T[] {
  return tabs.filter((t) => !AREA_TABS.has(t.key) || visible.tabs.has(t.key));
}
