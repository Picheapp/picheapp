import { cache } from 'react';
import { db, type Session } from '@/lib/auth';
import { manageableIds } from '@/lib/team';
import { applyFsmSchema } from '@/lib/fsm-schema';
import { isFieldService, type JobStatus, type QuoteItem } from '@/lib/fsm';
import { visibleAreaTabs } from '@/lib/business-areas';
import { activePlan } from '@/lib/plans';

export type FsmListing = { id: string; name: string; owner_id: string | null; category: string | null; type: string | null; town: string | null; phone: string | null; plan?: string | null; plan_until?: string | null; bookable?: boolean | null; modules?: string[] | null };

export type Job = {
  id: string;
  listing_id: string;
  number: number;
  title: string;
  description: string;
  status: JobStatus;
  priority: 'normal' | 'urgent';
  customer_name: string;
  customer_phone: string | null;
  customer_email: string | null;
  address: string;
  town: string;
  lat: number | null;
  lng: number | null;
  scheduled_at: string | null;
  duration_min: number;
  assigned_email: string | null;
  quote_items: QuoteItem[];
  quote_tax_pct: number;
  quote_total: number | null;
  quote_status: 'none' | 'draft' | 'sent' | 'accepted' | 'rejected';
  invoice_id: string | null;
  booking_id: string | null;
  started_at: string | null;
  done_at: string | null;
  created_at: string;
  updated_at: string;
};

export type JobNote = { id: string; job_id: string; kind: string; body: string; photo_url: string | null; author_email: string | null; created_at: string };

export const JOB_COLUMNS =
  'id,listing_id,number,title,description,status,priority,customer_name,customer_phone,customer_email,address,town,lat,lng,scheduled_at,duration_min,assigned_email,quote_items,quote_tax_pct,quote_total,quote_status,invoice_id,booking_id,started_at,done_at,created_at,updated_at';

/** Negocios que la persona administra, con categoría (una sola consulta por página). */
export const managedListings = cache(async (se: Session): Promise<FsmListing[]> => {
  const c = db();
  if (!c) return [];
  const ids = await manageableIds(se);
  if (!ids.length) return [];
  // '*' para no fallar si la columna modules todavía no existe.
  const { data } = await c.from('listings').select('*').in('id', ids).order('name');
  return ((data as Record<string, unknown>[]) || []).map((r) => ({
    id: String(r.id),
    name: String(r.name || ''),
    owner_id: (r.owner_id as string | null) ?? null,
    category: (r.category as string | null) ?? null,
    type: (r.type as string | null) ?? null,
    town: (r.town as string | null) ?? null,
    phone: (r.phone as string | null) ?? null,
    plan: (r.plan as string | null) ?? null,
    plan_until: (r.plan_until as string | null) ?? null,
    bookable: (r.bookable as boolean | null) ?? null,
    modules: Array.isArray(r.modules) ? (r.modules as string[]) : null,
  }));
});

/** Qué secciones del panel se ven, según las herramientas escogidas (o la categoría si no escogió). */
export const sectionsFor = cache(async (se: Session) => visibleAreaTabs(await managedListings(se)));

/** Servicio en campo es de los planes Pro y Premium (el admin de Pichea siempre lo ve). */
export function fsmAllowed(se: Session, l: { plan?: string | null; plan_until?: string | null }) {
  return se.isAdmin || activePlan(l.plan, l.plan_until) !== 'free';
}

/** Negocios de servicio en campo. Si no tiene ninguno, devuelve todos para que pueda probarlo igual. */
export async function fieldListings(se: Session): Promise<{ list: FsmListing[]; allField: boolean }> {
  const all = await managedListings(se);
  const field = all.filter((l) => (Array.isArray(l.modules) && l.modules.length ? l.modules.includes('servicio') : isFieldService(l)));
  return field.length ? { list: field, allField: true } : { list: all, allField: false };
}

function missingTable(e: { code?: string; message?: string } | null) {
  if (!e) return false;
  return e.code === '42P01' || e.code === 'PGRST205' || (/service_job/.test(e.message || '') && /(does not exist|schema cache|not find)/i.test(e.message || ''));
}

let ready = false;
/** Se asegura de que existan las tablas. Las crea la primera vez (solo añade). */
export async function ensureFsm(): Promise<string | null> {
  if (ready) return null;
  const c = db();
  if (!c) return 'Falta la conexión a la base de datos.';
  const probe = await c.from('service_job_notes').select('id').limit(1);
  if (!probe.error) {
    ready = true;
    return null;
  }
  if (!missingTable(probe.error)) return probe.error.message;
  const err = await applyFsmSchema();
  if (err) return err;
  // PostgREST recarga su lista de tablas al recibir el aviso; damos unos segundos.
  for (let i = 0; i < 6; i++) {
    await new Promise((r) => setTimeout(r, 800));
    const again = await c.from('service_job_notes').select('id').limit(1);
    if (!again.error) {
      ready = true;
      return null;
    }
  }
  return 'Las tablas se crearon. Recarga la página en unos segundos.';
}

/** Personas que pueden recibir trabajos: el dueño y el equipo del negocio. */
export async function crewFor(listing: FsmListing): Promise<{ email: string; label: string }[]> {
  const c = db();
  if (!c) return [];
  const [team, owner] = await Promise.all([
    c.from('listing_team').select('email').eq('listing_id', listing.id).order('created_at'),
    listing.owner_id ? c.from('profiles').select('email,full_name').eq('id', listing.owner_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const out: { email: string; label: string }[] = [];
  const o = owner.data as { email: string | null; full_name: string | null } | null;
  if (o?.email) out.push({ email: o.email.toLowerCase(), label: `${o.full_name || o.email} (dueño)` });
  for (const t of (team.data as { email: string }[]) || []) {
    const e = t.email.toLowerCase();
    if (!out.some((x) => x.email === e)) out.push({ email: e, label: e });
  }
  return out;
}

export function crewName(crew: { email: string; label: string }[], email: string | null) {
  if (!email) return 'Sin asignar';
  const c = crew.find((x) => x.email === email.toLowerCase());
  return c ? c.label.replace(' (dueño)', '') : email;
}
