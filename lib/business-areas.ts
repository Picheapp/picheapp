// Herramientas que cada negocio escoge al publicarse en Pichea ("¿Qué quieres hacer?").
// Cada una prende sus secciones en el panel. Sin escoger nada, el panel funciona como antes.
import { isFieldService, isRestaurant } from './fsm.ts';

export const AREAS = [
  { key: 'servicio', icon: 'wrench', label: 'Servicio en campo', desc: 'Trabajos en casa del cliente, técnicos, rutas, cotizaciones y facturas.', en: { label: 'Field service', desc: 'Jobs at the customer’s home, technicians, routes, quotes and invoices.' }, pro: true, tabs: ['servicio'] },
  { key: 'restaurante', icon: 'utensils', label: 'Restaurante', desc: 'Salón y mesas, menú, cocina, pedidos y entrega propia.', en: { label: 'Restaurant', desc: 'Dining room and tables, menu, kitchen, orders and your own delivery.' }, tabs: ['restaurante', 'mesas'] },
  { key: 'citas', icon: 'calendar', label: 'Citas y reservas (Booking Pro)', desc: 'Agenda con horarios, servicios y equipo; tus clientes reservan solos.', en: { label: 'Appointments & bookings (Booking Pro)', desc: 'Schedule with hours, services and team; customers book on their own.' }, tabs: ['reservas'] },
  { key: 'connect', icon: 'idcard', label: 'Tarjeta digital (Connect)', desc: 'Tarjetas de presentación digitales con QR y Wallet para tu equipo.', en: { label: 'Digital card (Connect)', desc: 'Digital business cards with QR and Wallet for your team.' }, tabs: ['connect'] },
  { key: 'ofertas', icon: 'percent', label: 'Ofertas y cupones', desc: 'Promociones pagadas y cupones con QR que dan puntos.', en: { label: 'Offers & coupons', desc: 'Paid promotions and QR coupons that earn points.' }, tabs: ['ofertas', 'cupones'] },
  { key: 'servicios', icon: 'briefcase', label: 'Vender servicios', desc: 'Tus servicios con precio, portafolio de trabajos y facturas.', en: { label: 'Sell services', desc: 'Your services with prices, a work portfolio and invoices.' }, tabs: ['portafolio'] },
  { key: 'productos', icon: 'bag', label: 'Vender productos (Tienda)', desc: 'Catálogo con fotos y precios, pedidos para recoger o entregar.', en: { label: 'Sell products (Store)', desc: 'Catalog with photos and prices, orders for pickup or delivery.' }, tabs: ['tienda'] },
  { key: 'eventos', icon: 'ticket', label: 'Eventos y boletos', desc: 'Fiestas, talleres o actividades con boletos QR.', en: { label: 'Events & tickets', desc: 'Parties, workshops or activities with QR tickets.' }, tabs: ['eventos'] },
  { key: 'market', icon: 'tag', label: 'Vender en Market', desc: 'Artículos sueltos, carros o casas en el Market de Pichea.', en: { label: 'Sell on Market', desc: 'Individual items, cars or homes on the Pichea Market.' }, tabs: [] as string[] },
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
