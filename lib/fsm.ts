// Servicio en campo (FSM) para proveedores: plomeros, electricistas, limpieza, aire, solar, etc.
// Este archivo no toca la base de datos: reglas, estados y cálculos que se pueden probar solos.

export const JOB_STATUSES = ['new', 'scheduled', 'en_route', 'in_progress', 'done', 'cancelled'] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const STATUS_INFO: Record<JobStatus, { label: string; short: string; bg: string; fg: string; next?: JobStatus; action?: string }> = {
  new: { label: 'Nuevo', short: 'Nuevos', bg: '#E0F4FA', fg: '#0F6E8C', next: 'scheduled', action: 'Programar' },
  scheduled: { label: 'Programado', short: 'Programados', bg: '#F1E8FD', fg: '#6B21A8', next: 'en_route', action: 'Voy en camino' },
  en_route: { label: 'En camino', short: 'En camino', bg: '#FFF4D6', fg: '#8A5A00', next: 'in_progress', action: 'Empezar trabajo' },
  in_progress: { label: 'En progreso', short: 'En progreso', bg: '#FDE8D8', fg: '#9A3412', next: 'done', action: 'Marcar completado' },
  done: { label: 'Completado', short: 'Completados', bg: '#EAF6EF', fg: '#1E6B3E' },
  cancelled: { label: 'Cancelado', short: 'Cancelados', bg: '#ECEFF3', fg: '#4A5568' },
};

export const BOARD_COLUMNS: JobStatus[] = ['new', 'scheduled', 'en_route', 'in_progress', 'done'];

export function isJobStatus(v: unknown): v is JobStatus {
  return typeof v === 'string' && (JOB_STATUSES as readonly string[]).includes(v);
}

/** Categorías de Pichea cuyos negocios van a casa o al local del cliente. */
export const FIELD_SERVICE_CATEGORIES = ['electricista', 'plomero', 'contratistas', 'jardineria', 'aire-acondicionado', 'limpieza', 'mecanico', 'fumigacion'] as const;

const FIELD_WORDS = [
  'plomer', 'plumb', 'electric', 'contratist', 'contractor', 'handyman', 'handy man', 'remodel', 'construcc', 'jardin', 'landscap', 'gardening',
  'aire acond', 'a/c', 'hvac', 'refrigera', 'limpieza', 'cleaning', 'janitorial', 'pressure wash', 'mecanic', 'mechanic', 'grua', 'grúa', 'tow',
  'fumiga', 'exterminad', 'pest', 'solar', 'placas', 'paneles', 'techo', 'roof', 'pintor', 'painting', 'piscina', 'pool service', 'cerrajer', 'locksmith',
  'instalac', 'installation', 'mantenimiento', 'maintenance', 'cisterna', 'generador', 'generator', 'impermeabiliz', 'mudanza', 'moving',
];

const RESTAURANT_CATEGORIES = ['restaurantes', 'vida-nocturna'];
const RESTAURANT_WORDS = ['restaurant', 'comida', 'food', 'bar ', 'bar&', 'bites', 'cafe', 'café', 'cocina', 'pizzer', 'panader', 'bakery', 'grill', 'burger', 'tacos', 'lechonera', 'parrilla'];

function words(l: { type?: string | null; name?: string | null }) {
  return ` ${(l.type || '')} ${(l.name || '')} `.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** ¿Este negocio trabaja en la calle (va a donde el cliente)? Primero por categoría; si no, por el tipo o el nombre. */
export function isFieldService(l: { category?: string | null; type?: string | null; name?: string | null }): boolean {
  const cat = (l.category || '').toLowerCase();
  if ((FIELD_SERVICE_CATEGORIES as readonly string[]).includes(cat)) return true;
  if (RESTAURANT_CATEGORIES.includes(cat)) return false;
  const w = words(l);
  return FIELD_WORDS.some((k) => w.includes(k.normalize('NFD').replace(/[\u0300-\u036f]/g, '')));
}

export function isRestaurant(l: { category?: string | null; type?: string | null; name?: string | null }): boolean {
  const cat = (l.category || '').toLowerCase();
  if (RESTAURANT_CATEGORIES.includes(cat)) return true;
  if ((FIELD_SERVICE_CATEGORIES as readonly string[]).includes(cat)) return false;
  const w = words(l);
  return RESTAURANT_WORDS.some((k) => w.includes(k));
}

/** Qué secciones del panel mostrar según los negocios de la persona. */
export function panelSections(listings: { category?: string | null; type?: string | null; name?: string | null }[]) {
  const field = listings.filter(isFieldService).length;
  return {
    // Solo quitamos el restaurante cuando todos sus negocios son de servicio en campo.
    restaurant: !(listings.length > 0 && field === listings.length),
    fieldService: field > 0,
  };
}

/** Quita del menú lo que no aplica: "Servicio en campo" solo a proveedores y el restaurante solo a quien lo usa. */
export function filterPanelTabs<T extends { key: string }>(tabs: T[], sections: { restaurant: boolean; fieldService: boolean }): T[] {
  return tabs.filter((t) => {
    if (t.key === 'servicio') return sections.fieldService;
    if (t.key === 'restaurante' || t.key === 'mesas') return sections.restaurant;
    return true;
  });
}

export type QuoteItem = { name: string; qty: number; price: number };

export function cleanItems(raw: unknown): QuoteItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x) => x && typeof x === 'object' && String((x as { name?: unknown }).name || '').trim())
    .slice(0, 50)
    .map((x) => {
      const o = x as { name?: unknown; qty?: unknown; price?: unknown };
      return {
        name: String(o.name).trim().slice(0, 140),
        qty: Math.max(0.01, Math.min(10000, Number(o.qty) || 1)),
        price: Math.round((Number(String(o.price ?? 0).replace(/[^0-9.-]/g, '')) || 0) * 100) / 100,
      };
    });
}

export function quoteTotals(items: QuoteItem[], taxPct: number) {
  const pct = Math.max(0, Math.min(30, Number(taxPct) || 0));
  const subtotal = Math.round(items.reduce((n, x) => n + x.qty * x.price, 0) * 100) / 100;
  const tax = Math.round(subtotal * pct) / 100;
  return { subtotal, tax, total: Math.round((subtotal + tax) * 100) / 100, taxPct: pct };
}

export type JobLite = {
  id: string;
  status: JobStatus;
  scheduled_at: string | null;
  assigned_email: string | null;
  quote_total: number | null;
  quote_status: string;
  invoice_id: string | null;
  done_at: string | null;
  created_at: string;
};

const PR_OFFSET_MS = 4 * 60 * 60 * 1000; // Puerto Rico es UTC-4 todo el año.

/** Día (AAAA-MM-DD) en hora de Puerto Rico. */
export function prDay(iso: string | Date): string {
  const t = typeof iso === 'string' ? Date.parse(iso) : iso.getTime();
  return new Date(t - PR_OFFSET_MS).toISOString().slice(0, 10);
}

/** Hora en Puerto Rico, por ejemplo "9:30 AM". */
export function prTime(iso: string): string {
  const d = new Date(Date.parse(iso) - PR_OFFSET_MS);
  let h = d.getUTCHours();
  const m = d.getUTCMinutes();
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, '0')} ${ap}`;
}

/** Convierte fecha y hora de un formulario (hora de Puerto Rico) a ISO UTC. */
export function prToIso(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const t = /^\d{2}:\d{2}$/.test(time) ? time : '09:00';
  const ms = Date.parse(`${date}T${t}:00Z`);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms + PR_OFFSET_MS).toISOString();
}

/** Para llenar <input type=date> y <input type=time> con la hora de Puerto Rico. */
export function isoToPrInputs(iso: string | null): { date: string; time: string } {
  if (!iso) return { date: '', time: '' };
  const d = new Date(Date.parse(iso) - PR_OFFSET_MS).toISOString();
  return { date: d.slice(0, 10), time: d.slice(11, 16) };
}

/** Lunes de la semana (en Puerto Rico) del día dado, y los 7 días. */
export function weekDays(anchorDay: string): string[] {
  const base = Date.parse(`${anchorDay}T12:00:00Z`);
  const dow = new Date(base).getUTCDay(); // 0 domingo
  const monday = base - ((dow + 6) % 7) * 86400000;
  return Array.from({ length: 7 }, (_, i) => new Date(monday + i * 86400000).toISOString().slice(0, 10));
}

export function shiftDay(day: string, days: number): string {
  return new Date(Date.parse(`${day}T12:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
}

export function fsmStats(jobs: JobLite[], now = new Date()) {
  const today = prDay(now);
  const month = today.slice(0, 7);
  const open = jobs.filter((j) => j.status !== 'done' && j.status !== 'cancelled');
  const doneMonth = jobs.filter((j) => j.status === 'done' && j.done_at && prDay(j.done_at).startsWith(month));
  const todayJobs = jobs.filter((j) => j.scheduled_at && prDay(j.scheduled_at) === today && j.status !== 'cancelled');
  const overdue = open.filter((j) => j.scheduled_at && prDay(j.scheduled_at) < today);
  const sentQuotes = jobs.filter((j) => j.quote_status === 'sent' || j.quote_status === 'accepted' || j.quote_status === 'rejected');
  const accepted = jobs.filter((j) => j.quote_status === 'accepted');
  const pipeline = open.reduce((n, j) => n + (j.quote_status === 'accepted' || j.quote_status === 'sent' ? Number(j.quote_total) || 0 : 0), 0);
  const unassigned = open.filter((j) => !j.assigned_email).length;
  const byStatus = Object.fromEntries(JOB_STATUSES.map((s) => [s, jobs.filter((j) => j.status === s).length])) as Record<JobStatus, number>;
  const toInvoice = jobs.filter((j) => j.status === 'done' && !j.invoice_id).length;
  return {
    today: todayJobs.length,
    open: open.length,
    overdue: overdue.length,
    unassigned,
    doneMonth: doneMonth.length,
    winRate: sentQuotes.length ? Math.round((accepted.length / sentQuotes.length) * 100) : null,
    pipeline: Math.round(pipeline * 100) / 100,
    toInvoice,
    byStatus,
  };
}

/** Enlace para abrir la dirección en Google Maps (o la app de mapas del teléfono). */
export function mapsLink(address: string, town?: string | null, lat?: number | null, lng?: number | null): string {
  if (lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng)) return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  const q = [address, town, 'Puerto Rico'].filter(Boolean).join(', ');
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;
}

/** Mapa incrustado de OpenStreetMap alrededor del punto. */
export function osmEmbed(lat: number, lng: number): string {
  const d = 0.008;
  const bbox = [lng - d, lat - d, lng + d, lat + d].map((n) => n.toFixed(5)).join('%2C');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat.toFixed(5)}%2C${lng.toFixed(5)}`;
}

/** Teléfono de Puerto Rico para wa.me (10 dígitos -> 1 + número). */
export function waNumber(phone: string | null | undefined): string {
  const d = (phone || '').replace(/\D/g, '');
  return d.length === 10 ? `1${d}` : d;
}

export function onMyWayText(business: string, customer: string, eta?: string) {
  return `Hola ${customer}, le escribe ${business}. Vamos en camino a su dirección${eta ? `; llegamos cerca de las ${eta}` : ''}. ¡Gracias!`;
}
