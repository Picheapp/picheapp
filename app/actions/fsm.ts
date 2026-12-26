'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { code, db, requireSession, type Session } from '@/lib/auth';
import { canManage } from '@/lib/team';
import { cleanItems, isJobStatus, prToIso, quoteTotals, STATUS_INFO, type JobStatus } from '@/lib/fsm';
import { ensureFsm, fsmAllowed } from '@/lib/fsm-data';
import { validPoint } from '@/lib/towns';

const s = (f: FormData, k: string, max = 500) => String(f.get(k) ?? '').trim().slice(0, max);
const jobUrl = (id: string, q = '') => `/panel/servicio/${encodeURIComponent(id)}${q ? `?${q}` : ''}`;

function client() {
  const c = db();
  if (!c) redirect('/panel/servicio?error=db');
  return c;
}

async function guardListing(listingId: string, next: string): Promise<Session> {
  const se = await requireSession(next);
  if (!listingId || !(await canManage(listingId, se))) redirect('/panel/servicio?error=permiso');
  await requirePlan(se, listingId);
  return se;
}

/** Crear trabajos es del plan Pro o Premium. */
async function requirePlan(se: Session, listingId: string) {
  const { data } = await client().from('listings').select('plan,plan_until').eq('id', listingId).maybeSingle();
  if (!fsmAllowed(se, (data as { plan?: string | null; plan_until?: string | null } | null) || {})) redirect(`/panel/servicio?negocio=${encodeURIComponent(listingId)}&error=plan`);
}

type JobRow = { id: string; listing_id: string; number: number; title: string; status: JobStatus; customer_name: string; customer_phone: string | null; customer_email: string | null; address: string; town: string; quote_items: unknown; quote_tax_pct: number; invoice_id: string | null; scheduled_at: string | null };

async function guardJob(id: string): Promise<{ se: Session; job: JobRow }> {
  const se = await requireSession('/panel/servicio');
  const c = client();
  const { data } = await c.from('service_jobs').select('id,listing_id,number,title,status,customer_name,customer_phone,customer_email,address,town,quote_items,quote_tax_pct,invoice_id,scheduled_at').eq('id', id).maybeSingle();
  const job = data as JobRow | null;
  if (!job || !(await canManage(job.listing_id, se))) redirect('/panel/servicio?error=permiso');
  return { se, job };
}

async function log(jobId: string, kind: string, body: string, by: string | null | undefined, photo?: string | null) {
  const c = db();
  if (!c) return;
  await c.from('service_job_notes').insert({ job_id: jobId, kind, body: body.slice(0, 2000), photo_url: photo ?? null, author_email: by ? by.toLowerCase() : null });
}

function jobFields(f: FormData) {
  const date = s(f, 'date', 10);
  const time = s(f, 'time', 5);
  const scheduled = date ? prToIso(date, time) : null;
  const duration = Math.max(15, Math.min(24 * 60, Math.round(Number(f.get('duration_min')) || 60)));
  const assigned = s(f, 'assigned_email', 120).toLowerCase();
  const email = s(f, 'customer_email', 120).toLowerCase();
  return {
    title: s(f, 'title', 140),
    description: s(f, 'description', 3000),
    priority: s(f, 'priority', 10) === 'urgent' ? 'urgent' : 'normal',
    customer_name: s(f, 'customer_name', 120),
    customer_phone: s(f, 'customer_phone', 30) || null,
    customer_email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email : null,
    address: s(f, 'address', 300),
    town: s(f, 'town', 80),
    scheduled_at: scheduled,
    duration_min: duration,
    assigned_email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(assigned) ? assigned : null,
  };
}

/** Crea un trabajo (orden de servicio). */
export async function createJob(f: FormData) {
  const listing = s(f, 'listing_id', 100);
  const se = await guardListing(listing, '/panel/servicio');
  const err = await ensureFsm();
  if (err) redirect(`/panel/servicio?error=${encodeURIComponent(err.slice(0, 120))}`);
  const c = client();
  const fields = jobFields(f);
  if (!fields.title) redirect(`/panel/servicio?negocio=${encodeURIComponent(listing)}&error=titulo#nuevo`);
  const { data: last } = await c.from('service_jobs').select('number').eq('listing_id', listing).order('number', { ascending: false }).limit(1).maybeSingle();
  const number = ((last?.number as number) || 0) + 1;
  const { data, error } = await c
    .from('service_jobs')
    .insert({ ...fields, listing_id: listing, number, status: fields.scheduled_at ? 'scheduled' : 'new', created_by: se.user.id })
    .select('id')
    .single();
  if (error || !data) redirect(`/panel/servicio?negocio=${encodeURIComponent(listing)}&error=guardar`);
  await log(data.id as string, 'status', `Trabajo #${number} creado${fields.scheduled_at ? ' y programado' : ''}.`, se.user.email);
  revalidatePath('/panel/servicio');
  redirect(jobUrl(data.id as string, 'ok=creado'));
}

/** Cambia datos del trabajo: cliente, dirección, fecha y técnico. */
export async function updateJob(f: FormData) {
  const id = s(f, 'id', 60);
  const { se, job } = await guardJob(id);
  const c = client();
  const fields = jobFields(f);
  if (!fields.title) redirect(jobUrl(id, 'error=titulo'));
  const point = validPoint(f.get('lat'), f.get('lng'));
  const patch: Record<string, unknown> = { ...fields, updated_at: new Date().toISOString() };
  if (point) {
    patch.lat = point[0];
    patch.lng = point[1];
  } else if (s(f, 'clear_point', 2) === '1') {
    patch.lat = null;
    patch.lng = null;
  }
  // Si se le pone fecha a un trabajo nuevo, pasa a programado.
  if (job.status === 'new' && fields.scheduled_at) patch.status = 'scheduled';
  await c.from('service_jobs').update(patch).eq('id', id);
  const changes: string[] = [];
  if (fields.scheduled_at !== job.scheduled_at && fields.scheduled_at) changes.push('fecha');
  await log(id, 'edit', `Datos del trabajo actualizados${changes.length ? ` (${changes.join(', ')})` : ''}.`, se.user.email);
  revalidatePath('/panel/servicio');
  redirect(jobUrl(id, 'ok=guardado'));
}

/** Guarda solo la ubicación exacta (por ejemplo, desde el teléfono del técnico en la casa del cliente). */
export async function saveJobPoint(f: FormData) {
  const id = s(f, 'id', 60);
  const { se } = await guardJob(id);
  const point = validPoint(f.get('lat'), f.get('lng'));
  if (!point) redirect(jobUrl(id, 'error=ubicacion'));
  await client().from('service_jobs').update({ lat: point[0], lng: point[1], updated_at: new Date().toISOString() }).eq('id', id);
  await log(id, 'edit', 'Ubicación exacta guardada.', se.user.email);
  redirect(jobUrl(id, 'ok=ubicacion'));
}

/** Mueve el trabajo de estado: nuevo, programado, en camino, en progreso, completado o cancelado. */
export async function setJobStatus(f: FormData) {
  const id = s(f, 'id', 60);
  const status = s(f, 'status', 20);
  if (!isJobStatus(status)) redirect(jobUrl(id, 'error=estado'));
  const { se, job } = await guardJob(id);
  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { status, updated_at: now };
  if (status === 'in_progress') patch.started_at = now;
  if (status === 'done') patch.done_at = now;
  if (status !== 'done') patch.done_at = null;
  await client().from('service_jobs').update(patch).eq('id', id);
  if (job.status !== status) await log(id, 'status', `${STATUS_INFO[job.status].label} → ${STATUS_INFO[status].label}`, se.user.email);
  revalidatePath('/panel/servicio');
  const back = s(f, 'back', 200);
  redirect(back.startsWith('/panel/servicio') ? back : jobUrl(id));
}

/** Asigna el trabajo a una persona del equipo. */
export async function assignJob(f: FormData) {
  const id = s(f, 'id', 60);
  const { se } = await guardJob(id);
  const email = s(f, 'assigned_email', 120).toLowerCase();
  const assigned = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email : null;
  await client().from('service_jobs').update({ assigned_email: assigned, updated_at: new Date().toISOString() }).eq('id', id);
  await log(id, 'edit', assigned ? `Asignado a ${assigned}.` : 'Quedó sin asignar.', se.user.email);
  revalidatePath('/panel/servicio');
  const back = s(f, 'back', 200);
  redirect(back.startsWith('/panel/servicio') ? back : jobUrl(id));
}

async function uploadPhoto(file: FormDataEntryValue | null, listing: string, job: string) {
  if (!file || typeof file !== 'object' || (file as File).size === 0) return null;
  const fl = file as File;
  if (fl.size > 6 * 1024 * 1024 || !fl.type.startsWith('image/')) return 'bad';
  const c = db();
  if (!c) return null;
  const ext = (fl.type.split('/')[1] || 'jpg').replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg';
  const path = `servicio/${listing}/${job}/${Date.now()}-${code(6)}.${ext}`;
  const { error } = await c.storage.from('listing-photos').upload(path, fl, { contentType: fl.type, upsert: false });
  return error ? null : c.storage.from('listing-photos').getPublicUrl(path).data.publicUrl;
}

/** Nota del trabajo con foto opcional (antes, después, materiales). */
export async function addJobNote(f: FormData) {
  const id = s(f, 'id', 60);
  const { se, job } = await guardJob(id);
  const body = s(f, 'body', 2000);
  const photo = await uploadPhoto(f.get('photo'), job.listing_id, id);
  if (photo === 'bad') redirect(jobUrl(id, 'error=foto#notas'));
  if (!body && !photo) redirect(jobUrl(id, 'error=nota#notas'));
  await log(id, photo ? 'photo' : 'note', body, se.user.email, photo);
  await client().from('service_jobs').update({ updated_at: new Date().toISOString() }).eq('id', id);
  redirect(jobUrl(id, 'ok=nota#notas'));
}

/** Guarda la cotización (estimado) del trabajo. */
export async function saveQuote(f: FormData) {
  const id = s(f, 'id', 60);
  const { se } = await guardJob(id);
  let raw: unknown = [];
  try {
    raw = JSON.parse(String(f.get('items') || '[]'));
  } catch {
    raw = [];
  }
  const items = cleanItems(raw);
  if (!items.length) redirect(jobUrl(id, 'error=cotizacion#cotizacion'));
  const t = quoteTotals(items, Number(f.get('tax_pct')));
  const status = s(f, 'quote_status', 10) === 'sent' ? 'sent' : 'draft';
  await client().from('service_jobs').update({ quote_items: items, quote_tax_pct: t.taxPct, quote_total: t.total, quote_status: status, updated_at: new Date().toISOString() }).eq('id', id);
  await log(id, 'quote', `Cotización ${status === 'sent' ? 'lista para enviar' : 'guardada'}: $${t.total.toFixed(2)}.`, se.user.email);
  revalidatePath('/panel/servicio');
  redirect(jobUrl(id, 'ok=cotizacion#cotizacion'));
}

/** El cliente aceptó o rechazó la cotización. */
export async function setQuoteStatus(f: FormData) {
  const id = s(f, 'id', 60);
  const st = s(f, 'quote_status', 10);
  if (!['sent', 'accepted', 'rejected', 'draft'].includes(st)) redirect(jobUrl(id));
  const { se } = await guardJob(id);
  await client().from('service_jobs').update({ quote_status: st, updated_at: new Date().toISOString() }).eq('id', id);
  const label: Record<string, string> = { sent: 'enviada al cliente', accepted: 'aceptada por el cliente', rejected: 'rechazada por el cliente', draft: 'devuelta a borrador' };
  await log(id, 'quote', `Cotización ${label[st]}.`, se.user.email);
  revalidatePath('/panel/servicio');
  redirect(jobUrl(id, 'ok=cotizacion#cotizacion'));
}

/** Crea la factura en Facturas con las líneas de la cotización y la enlaza al trabajo. */
export async function invoiceFromJob(f: FormData) {
  const id = s(f, 'id', 60);
  const { se, job } = await guardJob(id);
  const c = client();
  if (job.invoice_id) redirect(jobUrl(id, 'ok=factura#cotizacion'));
  const items = cleanItems(job.quote_items);
  if (!items.length) redirect(jobUrl(id, 'error=sinlineas#cotizacion'));
  if (!job.customer_name) redirect(jobUrl(id, 'error=cliente#datos'));
  const t = quoteTotals(items, job.quote_tax_pct);
  const { data: last } = await c.from('invoices').select('number').eq('listing_id', job.listing_id).order('number', { ascending: false }).limit(1).maybeSingle();
  const number = ((last?.number as number) || 1000) + 1;
  const fc = `F${code(9)}`;
  const where = [job.address, job.town].filter(Boolean).join(', ');
  const { data: inv, error } = await c
    .from('invoices')
    .insert({
      code: fc,
      number,
      listing_id: job.listing_id,
      created_by: se.user.id,
      client_name: job.customer_name,
      client_email: job.customer_email,
      client_phone: job.customer_phone,
      items,
      tax_pct: t.taxPct,
      subtotal: t.subtotal,
      tax: t.tax,
      total: t.total,
      notes: `Trabajo #${job.number}: ${job.title}${where ? ` · ${where}` : ''}`.slice(0, 1000),
      status: 'sent',
    })
    .select('id')
    .single();
  if (error || !inv) redirect(jobUrl(id, 'error=factura#cotizacion'));
  await c.from('service_jobs').update({ invoice_id: inv.id, updated_at: new Date().toISOString() }).eq('id', id);
  await log(id, 'invoice', `Factura #${number} creada por $${t.total.toFixed(2)}.`, se.user.email);
  revalidatePath('/panel/facturas');
  revalidatePath('/panel/servicio');
  redirect(jobUrl(id, 'ok=factura#cotizacion'));
}

/** Convierte una reserva de Pichea en un trabajo. */
export async function jobFromBooking(f: FormData) {
  const bookingId = s(f, 'booking_id', 60);
  const se = await requireSession('/panel/servicio');
  const err = await ensureFsm();
  if (err) redirect(`/panel/servicio?error=${encodeURIComponent(err.slice(0, 120))}`);
  const c = client();
  const { data: b } = await c.from('bookings').select('id,listing_id,user_id,user_email,date,note,status').eq('id', bookingId).maybeSingle();
  if (!b || !(await canManage(b.listing_id as string, se))) redirect('/panel/servicio?error=permiso');
  await requirePlan(se, b.listing_id as string);
  const { data: existing } = await c.from('service_jobs').select('id').eq('booking_id', bookingId).maybeSingle();
  if (existing) redirect(jobUrl(existing.id as string));
  const { data: p } = await c.from('profiles').select('full_name,phone').eq('id', b.user_id).maybeSingle();
  const { data: last } = await c.from('service_jobs').select('number').eq('listing_id', b.listing_id).order('number', { ascending: false }).limit(1).maybeSingle();
  const number = ((last?.number as number) || 0) + 1;
  const note = String(b.note || '').trim();
  const { data, error } = await c
    .from('service_jobs')
    .insert({
      listing_id: b.listing_id,
      number,
      title: note ? note.slice(0, 80) : 'Servicio solicitado por Pichea',
      description: note,
      status: 'scheduled',
      customer_name: (p?.full_name as string) || String(b.user_email || '').split('@')[0] || 'Cliente',
      customer_phone: (p?.phone as string) || null,
      customer_email: (b.user_email as string) || null,
      scheduled_at: prToIso(String(b.date), '09:00'),
      booking_id: b.id,
      created_by: se.user.id,
    })
    .select('id')
    .single();
  if (error || !data) redirect('/panel/servicio?error=guardar');
  await log(data.id as string, 'status', `Trabajo #${number} creado desde una reserva de Pichea.`, se.user.email);
  revalidatePath('/panel/servicio');
  redirect(jobUrl(data.id as string, 'ok=creado'));
}
