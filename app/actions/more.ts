'use server';

import { canManage } from '@/lib/team';
import { REVIEW_BUCKET } from '@/lib/review-media';
import { validRating } from '@/lib/community-rules';
import { commentSpamReason } from '@/lib/public-comment-spam';
import { formatQuoteMessage, QUOTE_LIMITS } from '@/lib/service-pro-quotes';

import { redirect } from 'next/navigation';
import { weekLines, type Week } from '@/lib/hours';
import { revalidatePath } from 'next/cache';
import { notifyFans } from '@/lib/fans';
import { addPoints, audit, code, db, getSession, getSettings, notify, requireAdmin, requireSession, requireSys, type Role } from '@/lib/auth';
import { createCheckout, findListingSubscription, hasStripe, setSubscriptionRenewal } from '@/lib/stripe';
import { activePlan } from '@/lib/plans';
import { applyPayment } from '@/lib/payments';

function s(f: FormData, k: string, max = 500) {
  return String(f.get(k) ?? '').trim().slice(0, max);
}
function num(f: FormData, k: string) {
  const v = Number(String(f.get(k) ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : null;
}
function crit(f: FormData, k: string) {
  const n = Number(f.get(k));
  return n >= 1 && n <= 5 ? Math.round(n) : null;
}
function must<T>(v: T | null | undefined): T {
  if (!v) redirect('/perfil?error=db');
  return v;
}

async function uploadPhoto(f: FormData, field: string, folder: string, name: string): Promise<string | null> {
  const file = f.get(field);
  if (!file || typeof file !== 'object' || !('size' in file) || (file as File).size === 0) return null;
  const fl = file as File;
  if (fl.size > 4 * 1024 * 1024 || !fl.type.startsWith('image/')) return null;
  const c = db();
  if (!c) return null;
  const ext = (fl.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const path = `${folder}/${name}-${Date.now().toString(36)}.${ext}`;
  const { error } = await c.storage.from('listing-photos').upload(path, fl, { contentType: fl.type, upsert: true });
  if (error) return null;
  return c.storage.from('listing-photos').getPublicUrl(path).data.publicUrl;
}

async function geocode(q: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=pr&q=${encodeURIComponent(q + ', Puerto Rico')}`;
    const r = await fetch(url, { headers: { 'User-Agent': 'Pichea/1.0 (pichea-app.vercel.app)' }, cache: 'no-store', signal: AbortSignal.timeout(5000) });
    if (!r.ok) return null;
    const j = (await r.json()) as { lat: string; lon: string }[];
    return j[0] ? { lat: Number(j[0].lat), lng: Number(j[0].lon) } : null;
  } catch {
    return null;
  }
}

async function admins(): Promise<string[]> {
  const c = db();
  if (!c) return [];
  const { data } = await c.from('profiles').select('id').in('role', ['admin', 'sysadmin']);
  return ((data as { id: string }[]) || []).map((r) => r.id);
}
async function notifyAdmins(text: string, href: string) {
  for (const id of await admins()) await notify(id, text, href);
}
async function ensureRole(userId: string, role: Role) {
  const c = db();
  if (!c) return;
  const { data } = await c.from('profiles').select('role').eq('id', userId).maybeSingle();
  if (data && data.role === 'user') await c.from('profiles').update({ role }).eq('id', userId);
}

/* ---------------- Cuenta ---------------- */

export async function updateProfile(f: FormData) {
  const se = await requireSession('/perfil');
  const c = must(db());
  await c.from('profiles').update({ full_name: s(f, 'full_name', 80) || se.name, phone: s(f, 'phone', 30) || null }).eq('id', se.user.id);
  revalidatePath('/perfil');
  redirect('/perfil?tab=ajustes&ok=1');
}

export async function readNotifications() {
  const se = await requireSession('/perfil');
  const c = must(db());
  await c.from('notifications').update({ read: true }).eq('user_id', se.user.id).eq('read', false);
  revalidatePath('/perfil');
}

/* ---------------- Reseñas ---------------- */

export async function addReview(f: FormData) {
  const id = s(f, 'listing_id', 100);
  const se = await requireSession(`/negocio/${id}`);
  const rating = Number(f.get('rating'));
  if (!validRating(rating)) redirect(`/negocio/${id}?error=rating#resenas`);
  const c = must(db());
  const { data: l } = await c.from('listings').select('owner_id,name').eq('id', id).eq('status','approved').maybeSingle();
  if (!l) redirect('/');
  if (await canManage(id, se)) redirect(`/negocio/${id}?error=propio#resenas`);
  const payload = { user_name: se.name, rating, body: s(f, 'body', 1200), r_service: crit(f, 'r_service'), r_quality: crit(f, 'r_quality'), r_price: crit(f, 'r_price') };
  const spam = commentSpamReason(payload.body);
  if (spam) redirect('/negocio/' + encodeURIComponent(id) + '?error=spam-' + spam + '#resenas');
  const { data: recent, error: recentError } = await c.from('reviews').select('listing_id,body')
    .eq('user_id', se.user.id).gte('created_at', new Date(Date.now() - 86_400_000).toISOString())
    .order('created_at', { ascending: false }).limit(25);
  if (recentError) redirect('/negocio/' + encodeURIComponent(id) + '?error=review#resenas');
  const otherReviews = (recent ?? []).filter(row => row.listing_id !== id);
  const duplicate = commentSpamReason(payload.body, otherReviews.map(row => row.body));
  if (duplicate) redirect('/negocio/' + encodeURIComponent(id) + '?error=spam-' + duplicate + '#resenas');
  if (otherReviews.length >= 20) {
    // Allow edits to an existing review without resetting its original publish date.
    const { data: own, error: ownError } = await c.from('reviews').select('id').eq('listing_id', id).eq('user_id', se.user.id).maybeSingle();
    if (ownError) redirect('/negocio/' + encodeURIComponent(id) + '?error=review#resenas');
    if (!own) redirect('/negocio/' + encodeURIComponent(id) + '?error=spam-limite#resenas');
  }
  // La inserción idempotente impide premiar dos veces si se envían dos formularios a la vez.
  const created = await c.from('reviews').upsert({ ...payload, listing_id:id, user_id:se.user.id, status:'approved' }, { onConflict:'listing_id,user_id',ignoreDuplicates:true }).select('id,status').maybeSingle();
  if (created.error) redirect(`/negocio/${id}?error=review#resenas`);
  const saved = created.data ? created : await c.from('reviews').update(payload).eq('listing_id',id).eq('user_id',se.user.id).select('id,status').maybeSingle();
  if (saved.error || !saved.data) redirect(`/negocio/${id}?error=review#resenas`);
  if (created.data) await addPoints(se.user.id, 10);
  if (saved.data.status === 'approved') await notify(l.owner_id as string | null, `Nueva reseña de ${rating}★ en ${l.name}`, '/panel?tab=resenas');
  revalidatePath(`/negocio/${id}`);
  redirect(`/negocio/${id}?resena=${saved.data.status==='approved'?'ok':'revision'}#resenas`);
}

export async function replyReview(f: FormData) {
  const se = await requireSession('/panel?tab=resenas');
  const c = must(db());
  const id = s(f, 'id', 60);
  const { data: r } = await c.from('reviews').select('id,user_id,listing_id,listings(owner_id,name)').eq('id', id).maybeSingle();
  const owner = (r as unknown as { listings: { owner_id: string; name: string } | null } | null)?.listings;
  if (!r || (owner?.owner_id !== se.user.id && !se.isAdmin)) return;
  const reply = s(f, 'reply', 800);
  const spam = commentSpamReason(reply);
  if (spam) redirect('/panel?tab=resenas&error=spam-' + spam);
  const { error } = await c.from('reviews').update({ reply: reply || null }).eq('id', id);
  if (error) redirect('/panel?tab=resenas&error=resena');
  if (reply) await notify(r.user_id as string, `${owner?.name} respondió tu reseña`, `/negocio/${r.listing_id}#resenas`);
  revalidatePath('/panel');
}

export async function reportReview(f: FormData) {
  const se = await requireSession('/panel?tab=resenas');
  const c = must(db());
  const id = s(f, 'id', 60);
  const { data: review } = await c.from('reviews').select('listing_id').eq('id', id).maybeSingle();
  if (!review || !(await canManage(review.listing_id, se))) return;
  await c.from('reviews').update({ status: 'reported' }).eq('id', id);
  await audit(se.user.email, 'review.report', id);
  await notifyAdmins('Una reseña fue reportada', '/admin?tab=resenas');
  revalidatePath('/panel');
}

/* ---------------- Reclamar negocio ---------------- */

export async function submitClaim(f: FormData) {
  const id = s(f, 'listing_id', 100);
  const se = await requireSession(`/reclamar/${id}`);
  const c = must(db());
  const { data: l } = await c.from('listings').select('id,name,claimed').eq('id', id).maybeSingle();
  if (!l) redirect('/');
  if (l.claimed) redirect(`/negocio/${id}`);
  await c.from('claims').insert({
    listing_id: id,
    user_id: se.user.id,
    email: se.user.email,
    name: s(f, 'name', 80) || se.name,
    phone: s(f, 'phone', 30),
    proof: s(f, 'proof', 800),
  });
  await audit(se.user.email, 'claim.submit', id);
  await notifyAdmins(`Nuevo reclamo: ${l.name}`, '/admin?tab=reclamos');
  redirect(`/reclamar/${id}?ok=1`);
}

export async function adminClaim(f: FormData) {
  const se = await requireAdmin();
  const c = must(db());
  const id = s(f, 'id', 60);
  const action = s(f, 'action', 20);
  const { data: cl } = await c.from('claims').select('*').eq('id', id).maybeSingle();
  if (!cl) return;
  if (action === 'approve') {
    await c.from('listings').update({ owner_id: cl.user_id, claimed: true, verified: true }).eq('id', cl.listing_id);
    await c.from('claims').update({ status: 'approved' }).eq('id', id);
    await c.from('claims').update({ status: 'rejected' }).eq('listing_id', cl.listing_id).eq('status', 'pending');
    await ensureRole(cl.user_id, 'business');
    await notify(cl.user_id, '¡Aprobado! Ya puedes administrar tu negocio en Pichea.', '/panel');
  } else {
    await c.from('claims').update({ status: 'rejected' }).eq('id', id);
    await notify(cl.user_id, 'Tu reclamo no fue aprobado. Escríbenos para verificarlo.', `/negocio/${cl.listing_id}`);
  }
  await audit(se.user.email, `claim.${action}`, cl.listing_id);
  revalidatePath('/admin');
  revalidatePath(`/negocio/${cl.listing_id}`);
}

/* ---------------- Chat ---------------- */

export async function startConversation(f: FormData) {
  const kind = s(f, 'kind', 20);
  const ref = s(f, 'ref', 100);
  const se = await requireSession(kind === 'listing' ? `/negocio/${ref}` : '/mensajes');
  const c = must(db());
  let owner: string | null = null;
  let subject = '';
  if (kind === 'listing') {
    const { data } = await c.from('listings').select('owner_id,name').eq('id', ref).maybeSingle();
    owner = (data?.owner_id as string) || null;
    subject = (data?.name as string) || 'Negocio';
    if (!owner) redirect(`/negocio/${ref}?error=sinchat`);
  } else if (kind === 'classified') {
    const { data } = await c.from('classifieds').select('owner_id,title').eq('id', ref).maybeSingle();
    owner = (data?.owner_id as string) || null;
    subject = (data?.title as string) || 'Anuncio';
  } else if (kind === 'task') {
    const { data } = await c.from('tasks').select('user_id,title').eq('id', ref).maybeSingle();
    owner = (data?.user_id as string) || null;
    subject = (data?.title as string) || 'Tarea';
  } else if (kind === 'support') {
    owner = (await admins())[0] || null;
    subject = 'Soporte Pichea';
  }
  if (!owner) redirect('/mensajes?error=destino');
  if (owner === se.user.id) redirect('/mensajes?error=propio');

  const { data: existing } = await c.from('conversations').select('id').eq('kind', kind).eq('ref', ref).eq('customer_id', se.user.id).maybeSingle();
  let cid = existing?.id as string | undefined;
  if (!cid) {
    const { data: created } = await c
      .from('conversations')
      .insert({ kind, ref, subject, customer_id: se.user.id, owner_id: owner })
      .select('id')
      .single();
    cid = created?.id as string | undefined;
  }
  const first = s(f, 'body', 1000);
  if (cid && first) {
    await c.from('messages').insert({ conversation_id: cid, sender_id: se.user.id, body: first });
    await notify(owner, `Nuevo mensaje sobre ${subject}`, `/mensajes/${cid}`);
  }
  redirect(cid ? `/mensajes/${cid}` : '/mensajes');
}

export async function sendMessage(f: FormData) {
  const id = s(f, 'conversation_id', 60);
  const se = await requireSession(`/mensajes/${id}`);
  const body = s(f, 'body', 2000);
  if (!body) return;
  const c = must(db());
  const { data: cv } = await c.from('conversations').select('*').eq('id', id).maybeSingle();
  if (!cv || (cv.customer_id !== se.user.id && cv.owner_id !== se.user.id)) return;
  await c.from('messages').insert({ conversation_id: id, sender_id: se.user.id, body });
  await c.from('conversations').update({ last_at: new Date().toISOString() }).eq('id', id);
  const other = cv.customer_id === se.user.id ? cv.owner_id : cv.customer_id;
  await notify(other, `${se.name}: ${body.slice(0, 60)}`, `/mensajes/${id}`);
  revalidatePath(`/mensajes/${id}`);
}

/* ---------------- Negocios (dueño) ---------------- */

export async function updateListing(f: FormData) {
  const id = s(f, 'id', 100);
  const se = await requireSession(`/panel/editar/${id}`);
  const c = must(db());
  if (!(await canManage(id, se))) redirect('/panel');
  const photo = await uploadPhoto(f, 'foto', se.user.id, id);
  const mode = s(f, 'booking_mode', 10);
  const hour = (k: string, d: number) => {
    const n = Number(f.get(k));
    return Number.isInteger(n) && n >= 0 && n <= 24 ? n : d;
  };
  const patch: Record<string, unknown> = {
    name: s(f, 'name', 120),
    about: s(f, 'about', 2000),
    address: s(f, 'address', 200),
    town: s(f, 'town', 80),
    phone: s(f, 'phone', 30) || null,
    whatsapp: s(f, 'whatsapp', 30) || null,
    website: s(f, 'website', 200) || null,
    video_url: s(f, 'video_url', 300) || null,
    price_from: num(f, 'price_from'),
    price_day: num(f, 'price_day'),
    price_weekend: num(f, 'price_weekend'),
    bookable: f.get('bookable') === 'on',
    booking_mode: ['day', 'slot', 'range'].includes(mode) ? mode : 'day',
    slot_minutes: [15, 30, 45, 60, 90, 120].includes(Number(f.get('slot_minutes'))) ? Number(f.get('slot_minutes')) : 60,
    open_hour: hour('open_hour', 9),
    close_hour: hour('close_hour', 18),
    extras: s(f, 'extras', 2000)
      .split('\n')
      .map((line) => {
        const m = line.match(/^(.+?)[\s\-–:|]+\$?\s*([0-9]+(?:\.[0-9]{1,2})?)\s*$/);
        return m ? { name: m[1].trim().slice(0, 60), price: Number(m[2]) } : null;
      })
      .filter(Boolean)
      .slice(0, 12),
    ical_import: /^https:\/\//.test(s(f, 'ical_import', 500)) ? s(f, 'ical_import', 500) : null,
    limit_to_hours: f.get('limit_to_hours') === 'on',
    features: f.getAll('feature').map(String).filter((x) => /^[a-z]{2,20}$/.test(x)).slice(0, 16),
  };
  // Horario por día de la semana (h_o_0 … h_c_6, h_x_N = cerrado)
  if (f.has('h_o_1')) {
    const t = (k: string) => {
      const v = s(f, k, 5);
      return /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : '';
    };
    const week = [0, 1, 2, 3, 4, 5, 6].map((d) => {
      if (f.get(`h_x_${d}`) === 'on') return null;
      if (f.get(`h_24_${d}`) === 'on') return ['00:00', '24:00'];
      const o = t(`h_o_${d}`);
      const cl = t(`h_c_${d}`);
      return o && cl ? [o, cl] : null;
    });
    patch.week_hours = week.some(Boolean) ? week : null;
    patch.hours = week.some(Boolean) ? weekLines(week as Week).map((x) => `${x.day}: ${x.text}`).join('\n') : null;
  }
  if (!patch.name) delete patch.name;
  if (photo) Object.assign(patch, { photo_url: photo, photo_credit: null });

  // Galería: añade fotos nuevas y quita las marcadas
  const { data: cur } = await c.from('listings').select('gallery,address,town,lat').eq('id', id).maybeSingle();
  const remove = new Set(f.getAll('remove_photo').map(String));
  let gallery: string[] = ((cur?.gallery as string[]) || []).filter((g) => !remove.has(g));
  const files = f.getAll('galeria').filter((x) => typeof x === 'object' && (x as File).size > 0).slice(0, 8);
  for (let i = 0; i < files.length && gallery.length < 12; i++) {
    const one = new FormData();
    one.set('g', files[i]);
    const url = await uploadPhoto(one, 'g', se.user.id, `${id}-g${i}`);
    if (url) gallery.push(url);
  }
  gallery = gallery.slice(0, 12);
  patch.gallery = gallery;

  // Ubicación exacta (OpenStreetMap) cuando cambia la dirección
  const addr = `${patch.address || ''}, ${patch.town || ''}`;
  if (patch.address && (addr !== `${cur?.address || ''}, ${cur?.town || ''}` || !cur?.lat)) {
    const geo = await geocode(addr);
    if (geo) Object.assign(patch, geo);
  }
  await c.from('listings').update(patch).eq('id', id);
  revalidatePath(`/negocio/${id}`);
  redirect(`/panel?tab=negocios&ok=1`);
}

/* ---------------- Reportes y búsquedas guardadas ---------------- */

export async function reportListing(f: FormData) {
  const ref = s(f, 'ref', 100);
  const kind = s(f, 'kind', 20) || 'listing';
  const se = await getSession();
  const c = must(db());
  const reason = s(f, 'reason', 60);
  if (!ref || !reason) return;
  await c.from('reports').insert({ kind, ref, user_id: se?.user.id ?? null, reason, details: s(f, 'details', 800) || null });
  await notifyAdmins(`Reporte (${reason}) en ${kind} ${ref}`, '/admin?tab=reportes');
  redirect(kind === 'listing' ? `/negocio/${ref}?reportado=1` : `/clasificados/${ref}`);
}

export async function adminReport(f: FormData) {
  const se = await requireAdmin();
  const c = must(db());
  const id = s(f, 'id', 60);
  const status = s(f, 'action', 20) === 'resolve' ? 'resolved' : 'dismissed';
  await c.from('reports').update({ status }).eq('id', id);
  await audit(se.user.email, `report.${status}`, id);
  revalidatePath('/admin');
}

export async function saveSearch(f: FormData) {
  const q = s(f, 'q', 200);
  const se = await requireSession(`/buscar?q=${encodeURIComponent(q)}`);
  const c = must(db());
  if (q) await c.from('saved_searches').upsert({ user_id: se.user.id, query: q }, { onConflict: 'user_id,query' });
  redirect(`/buscar?q=${encodeURIComponent(q)}&guardada=1`);
}

export async function deleteSearch(f: FormData) {
  const se = await requireSession('/perfil?tab=busquedas');
  const c = must(db());
  await c.from('saved_searches').delete().eq('id', s(f, 'id', 60)).eq('user_id', se.user.id);
  revalidatePath('/perfil');
}

/* ---------------- Cupones ---------------- */

export async function createCoupon(f: FormData) {
  const se = await requireSession('/panel?tab=cupones');
  const c = must(db());
  const listing = s(f, 'listing_id', 100);
  if (!(await canManage(listing, se))) return;
  const codeTxt = s(f, 'code', 20).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const percent = Math.max(1, Math.min(90, Number(f.get('percent')) || 10));
  if (!codeTxt) redirect('/panel?tab=cupones&error=codigo');
  const exp = s(f, 'expires', 10);
  await c.from('coupons').upsert(
    { listing_id: listing, owner_id: se.user.id, code: codeTxt, percent, max_uses: Number(f.get('max_uses')) || null, expires: /^\d{4}-\d{2}-\d{2}$/.test(exp) ? exp : null, active: true },
    { onConflict: 'listing_id,code' },
  );
  // Pichea 3: oferta pública en el perfil (columna nueva; si no existe todavía, se ignora).
  if (f.get('public') === 'on') await c.from('coupons').update({ public: true, title: s(f, 'title', 80) || null }).eq('listing_id', listing).eq('code', codeTxt);
  revalidatePath('/panel');
  revalidatePath(`/negocio/${listing}`);
  redirect('/panel?tab=cupones&ok=1');
}

export async function couponAction(f: FormData) {
  const se = await requireSession('/panel?tab=cupones');
  const c = must(db());
  const id = s(f, 'id', 60);
  const action = s(f, 'action', 20);
  const { data: cp } = await c.from('coupons').select('owner_id,active').eq('id', id).maybeSingle();
  if (!cp || (cp.owner_id !== se.user.id && !se.isAdmin)) return;
  if (action === 'delete') await c.from('coupons').delete().eq('id', id);
  else await c.from('coupons').update({ active: !cp.active }).eq('id', id);
  revalidatePath('/panel');
}

/* ---------------- Importar CSV (admin) ---------------- */

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',' || ch === ';' || ch === '\t') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some((x) => x)) rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  row.push(cell.trim());
  if (row.some((x) => x)) rows.push(row);
  return rows;
}

export async function importCsv(f: FormData) {
  const se = await requireAdmin();
  const c = must(db());
  let text = s(f, 'csv', 500000);
  const file = f.get('file');
  if (file && typeof file === 'object' && (file as File).size > 0) text = (await (file as File).text()).slice(0, 2_000_000);
  const rows = parseCsv(text);
  if (rows.length < 2) redirect('/admin?tab=importar&error=vacio');
  const head = rows[0].map((h) => h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
  const col = (...names: string[]) => head.findIndex((h) => names.includes(h));
  const iName = col('name', 'nombre');
  const iCat = col('category', 'categoria');
  if (iName < 0 || iCat < 0) redirect('/admin?tab=importar&error=columnas');
  const iType = col('type', 'tipo');
  const iTown = col('town', 'pueblo');
  const iAddr = col('address', 'direccion');
  const iPhone = col('phone', 'telefono');
  const iAbout = col('about', 'descripcion');
  const iWeb = col('website', 'web', 'sitio');
  const status = f.get('publish') === 'on' ? 'approved' : 'pending';
  const BGS = ['#E4F2E7', '#E3EEF8', '#E0F4FA', '#F1E8FD', '#FFF4D6', '#FDE8D8', '#FCE7F3'];
  const slug = (n: string) =>
    n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'negocio';
  const get = (r: string[], i: number, max = 300) => (i >= 0 ? (r[i] || '').slice(0, max) : '');
  const batch = rows.slice(1, 2001).map((r, i) => ({
    id: `${slug(get(r, iName))}-${Math.random().toString(36).slice(2, 6)}`,
    name: get(r, iName, 120),
    category: get(r, iCat, 60).toLowerCase(),
    type: get(r, iType, 80) || get(r, iCat, 80),
    town: get(r, iTown, 80),
    address: get(r, iAddr, 200),
    phone: get(r, iPhone, 30) || null,
    about: get(r, iAbout, 1500),
    website: get(r, iWeb, 200) || null,
    bg: BGS[i % BGS.length],
    status,
    claimed: false,
    verified: false,
  })).filter((r) => r.name && r.category);
  let ok = 0;
  for (let i = 0; i < batch.length; i += 200) {
    const { error } = await c.from('listings').insert(batch.slice(i, i + 200));
    if (!error) ok += Math.min(200, batch.length - i);
  }
  await audit(se.user.email, 'listings.import', `${ok} filas`);
  revalidatePath('/');
  redirect(`/admin?tab=importar&ok=${ok}`);
}

/* ---------------- Clasificados ---------------- */

export async function createClassified(f: FormData) {
  const se = await requireSession('/vender/nuevo');
  const c = must(db());
  const title = s(f, 'title', 120);
  if (!title) redirect('/vender/nuevo?error=datos');
  const photo = await uploadPhoto(f, 'foto', se.user.id, 'clasificado');
  await c.from('classifieds').insert({
    owner_id: se.user.id,
    title,
    category: s(f, 'category', 40) || 'articulos',
    price: num(f, 'price'),
    town: s(f, 'town', 80),
    description: s(f, 'description', 3000),
    contact_phone: s(f, 'phone', 30) || null,
    photo_url: photo,
  });
  await ensureRole(se.user.id, 'seller');
  await notifyAdmins(`Nuevo anuncio por aprobar: ${title}`, '/admin?tab=clasificados');
  revalidatePath('/vender');
  redirect('/vender?nuevo=1');
}

export async function classifiedAction(f: FormData) {
  const se = await requireSession('/vender');
  const c = must(db());
  const id = s(f, 'id', 60);
  const action = s(f, 'action', 20);
  const { data: it } = await c.from('classifieds').select('owner_id,title,status').eq('id', id).maybeSingle();
  if (!it || (it.owner_id !== se.user.id && !se.isAdmin)) return;
  if (action === 'sold') await c.from('classifieds').update({ status: 'sold' }).eq('id', id);
  if (action === 'relist') await c.from('classifieds').update({ status: 'pending' }).eq('id', id);
  if (action === 'delete') await c.from('classifieds').delete().eq('id', id);
  if (action === 'boost') {
    const st = await getSettings();
    const amount = Number(st.boost_price) || 5;
    const url = await pay(se.user.id, se.user.email, 'boost', id, amount, `Destacar anuncio: ${it.title}`, '/vender');
    if (url) redirect(url);
    redirect('/vender?sinpago=1');
  }
  revalidatePath('/vender');
  revalidatePath('/clasificados');
}

export async function adminClassified(f: FormData) {
  const se = await requireAdmin();
  const c = must(db());
  const id = s(f, 'id', 60);
  const action = s(f, 'action', 20);
  const { data: it } = await c.from('classifieds').select('owner_id,title').eq('id', id).maybeSingle();
  if (!it) return;
  if (action === 'approve') await c.from('classifieds').update({ status: 'approved' }).eq('id', id);
  if (action === 'reject') await c.from('classifieds').update({ status: 'rejected' }).eq('id', id);
  if (action === 'delete') await c.from('classifieds').delete().eq('id', id);
  if (action === 'boost') await c.from('classifieds').update({ boosted: true }).eq('id', id);
  if (action !== 'delete') await notify(it.owner_id as string, `Tu anuncio "${it.title}": ${action === 'approve' ? 'publicado' : action === 'reject' ? 'no aprobado' : 'destacado'}`, '/vender');
  await audit(se.user.email, `classified.${action}`, id);
  revalidatePath('/admin');
  revalidatePath('/clasificados');
}

/* ---------------- Tareas y cotizaciones ---------------- */

export async function createTask(f: FormData) {
  const se = await requireSession('/tareas/nueva');
  const c = must(db());
  const title = s(f, 'title', 120);
  if (!title) redirect('/tareas/nueva?error=datos');
  const d = s(f, 'when_date', 10);
  const { data } = await c
    .from('tasks')
    .insert({
      user_id: se.user.id,
      title,
      category: s(f, 'category', 60) || 'otros',
      town: s(f, 'town', 80),
      budget: num(f, 'budget'),
      description: s(f, 'description', 3000),
      when_date: /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null,
    })
    .select('id')
    .single();
  redirect(data ? `/tareas/${data.id}?nueva=1` : '/tareas');
}

export async function sendQuote(f: FormData) {
  const id = s(f, 'task_id', 60);
  if (!/^[0-9a-f-]{36}$/.test(id)) redirect('/tareas');
  const se = await requireSession(`/tareas/${id}`);
  const c = must(db());
  const rawAmount = s(f, 'amount', 24);
  const amount = /^\d+(?:[.,]\d{1,2})?$/.test(rawAmount) ? Number(rawAmount.replace(',', '.')) : 0;
  const { data: t } = await c.from('tasks').select('user_id,title,status').eq('id', id).maybeSingle();
  if (!t || t.status !== 'open' || amount <= 0 || amount > 10_000_000) redirect(`/tareas/${id}?error=cotizacion`);
  if (t.user_id === se.user.id) redirect(`/tareas/${id}?error=propia`);
  const scope = s(f, 'scope', QUOTE_LIMITS.scope);
  const timing = s(f, 'timing', QUOTE_LIMITS.timing);
  const notes = s(f, 'notes', QUOTE_LIMITS.notes);
  const message = formatQuoteMessage({ scope, timing, notes }) || s(f, 'message', 1000);
  const fields = { pro_name: se.name, amount, message };
  const revised = await c.from('quotes').update(fields).eq('task_id', id).eq('pro_id', se.user.id)
    .eq('status', 'pending').select('id').maybeSingle();
  if (revised.error) redirect(`/tareas/${id}?error=cotizacion`);
  if (!revised.data) {
    const created = await c.from('quotes').insert({ ...fields, task_id: id, pro_id: se.user.id, status: 'pending' });
    if (created.error) redirect(`/tareas/${id}?error=cotizacion`);
  }
  await notify(t.user_id as string, `Nueva cotización de ${amount} para "${t.title}"`, `/tareas/${id}`);
  redirect(`/tareas/${id}?cotizado=1`);
}

export async function acceptQuote(f: FormData) {
  const id = s(f, 'quote_id', 60);
  const se = await requireSession('/perfil?tab=tareas');
  if (!/^[0-9a-f-]{36}$/.test(id)) return;
  const c = must(db());
  const { data: q } = await c.from('quotes').select('id,task_id,pro_id,status,tasks(user_id,title,status)').eq('id', id).maybeSingle();
  const task = (q as unknown as { tasks: { user_id: string; title: string; status: string } | null } | null)?.tasks;
  if (!q || task?.user_id !== se.user.id || task.status !== 'open' || q.status !== 'pending' || se.user.id === q.pro_id) return;
  // Claim only if still open, so competing acceptance requests cannot assign two quotes.
  const claim = await c.from('tasks').update({ status: 'assigned' }).eq('id', q.task_id)
    .eq('user_id', se.user.id).eq('status', 'open').select('id').maybeSingle();
  if (claim.error || !claim.data) return;
  const accepted = await c.from('quotes').update({ status: 'accepted' }).eq('id', id)
    .eq('task_id', q.task_id).eq('status', 'pending').select('id').maybeSingle();
  if (accepted.error) {
    // The write may have reached the database. Do not reopen until the result is known.
    redirect(`/tareas/${q.task_id}?error=aceptar`);
  }
  if (!accepted.data) {
    await c.from('tasks').update({ status: 'open' }).eq('id', q.task_id)
      .eq('user_id', se.user.id).eq('status', 'assigned');
    redirect(`/tareas/${q.task_id}?error=aceptar`);
  }
  await c.from('quotes').update({ status: 'rejected' }).eq('task_id', q.task_id).eq('status', 'pending').neq('id', id);
  await notify(q.pro_id as string, `¡Aceptaron tu cotización para "${task.title}"!`, `/tareas/${q.task_id}`);
  revalidatePath(`/tareas/${q.task_id}`);
}

export async function taskAction(f: FormData) {
  const id = s(f, 'id', 60);
  const se = await requireSession(`/tareas/${id}`);
  const c = must(db());
  const action = s(f, 'action', 20);
  const { data: t } = await c.from('tasks').select('user_id').eq('id', id).maybeSingle();
  if (!t || (t.user_id !== se.user.id && !se.isAdmin)) return;
  if (action === 'done') await c.from('tasks').update({ status: 'done' }).eq('id', id);
  if (action === 'cancel') await c.from('tasks').update({ status: 'cancelled' }).eq('id', id);
  if (action === 'delete' && se.isAdmin) await c.from('tasks').delete().eq('id', id);
  revalidatePath(`/tareas/${id}`);
  revalidatePath('/tareas');
}

/* ---------------- Eventos y boletos ---------------- */

export async function createEvent(f: FormData) {
  const se = await requireSession('/panel/evento');
  const c = must(db());
  const title = s(f, 'title', 140);
  const when = s(f, 'starts_at', 20);
  if (!title || !when) redirect('/panel/evento?error=datos');
  const photo = await uploadPhoto(f, 'foto', se.user.id, 'evento');
  // Tipos de boleto: una línea por tipo → "VIP | 50 | 100" (nombre | precio | cupo)
  const types = s(f, 'ticket_types', 1500)
    .split('\n')
    .map((ln) => ln.split('|').map((x) => x.trim()))
    .filter((p) => p[0])
    .slice(0, 8)
    .map((p, i) => ({ name: p[0].slice(0, 40), price: Math.max(0, Number((p[1] || '0').replace(/[^0-9.]/g, '')) || 0), capacity: p[2] ? Math.max(1, Math.floor(Number(p[2]) || 0)) || null : null, sort: i }));
  // Evento recurrente: repetir semanalmente N veces
  const repeat = Math.max(1, Math.min(12, Number(f.get('repeat_weeks')) || 1));
  const series = repeat > 1 ? crypto.randomUUID() : null;
  const start = new Date(`${when}:00-04:00`);
  for (let w = 0; w < repeat; w++) {
    const { data: ev } = await c
      .from('events')
      .insert({
        owner_id: se.user.id,
        listing_id: s(f, 'listing_id', 100) || null,
        title,
        venue: s(f, 'venue', 140),
        town: s(f, 'town', 80),
        starts_at: new Date(start.getTime() + w * 7 * 864e5).toISOString(),
        price: types.length ? Math.min(...types.map((t) => t.price)) : num(f, 'price') || 0,
        capacity: types.length && types.every((t) => t.capacity) ? types.reduce((n, t) => n + (t.capacity || 0), 0) : Number(f.get('capacity')) || null,
        description: s(f, 'description', 3000),
        photo_url: photo,
        series_id: series,
      })
      .select('id')
      .single();
    if (ev && types.length) await c.from('ticket_types').insert(types.map((t) => ({ ...t, event_id: ev.id })));
  }
  await notifyAdmins(`Nuevo evento por aprobar: ${title}`, '/admin?tab=eventos');
  redirect('/panel?tab=eventos&nuevo=1');
}

export async function adminEvent(f: FormData) {
  const se = await requireAdmin();
  const c = must(db());
  const id = s(f, 'id', 60);
  const action = s(f, 'action', 20);
  if (!['approve', 'reject', 'cancel'].includes(action)) return;
  const status = action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'cancelled';
  const update = c.from('events').update({ status }).eq('id', id);
  // A recurring date must pass the explicit, ticket-aware cancellation route.
  const scoped = status === 'cancelled' ? update.is('series_id', null).eq('status', 'approved') : update.eq('status', 'pending');
  const { data: ev } = await scoped.select('owner_id,title,listing_id,listings(name)').maybeSingle();
  if (ev && status === 'approved') {
    const name = (ev as unknown as { listings?: { name?: string } | null }).listings?.name;
    await notifyFans(ev.listing_id as string | null, `${name || 'Un negocio que sigues'} tiene un evento nuevo: ${ev.title}`, `/eventos/${id}`, ev.owner_id as string);
  }
  if (ev) await notify(ev.owner_id as string, `Tu evento "${ev.title}": ${STATUS_TEXT[status]}`, '/panel?tab=eventos');
  if (ev) await audit(se.user.email, `event.${action}`, id);
  revalidatePath('/admin');
  revalidatePath('/eventos');
}
const STATUS_TEXT: Record<string, string> = { approved: 'publicado', rejected: 'no aprobado', cancelled: 'cancelado' };

export async function buyTicket(f: FormData) {
  const id = s(f, 'event_id', 60);
  const se = await requireSession(`/eventos/${id}`);
  const c = must(db());
  const qty = Number(f.get('qty') || 1);
  if (!Number.isInteger(qty) || qty < 1 || qty > 10) redirect(`/eventos/${id}?error=cantidad`);
  const { data: ev } = await c.from('events').select('id,title,price,capacity,status,owner_id').eq('id', id).maybeSingle();
  if (!ev || ev.status !== 'approved') redirect('/eventos');
  const { data: soldRows } = await c.from('tickets').select('qty,ticket_type_id').eq('event_id', id).neq('status', 'cancelled');
  const soldList = (soldRows as { qty: number; ticket_type_id: string | null }[]) || [];
  if (ev.capacity) {
    const n = soldList.reduce((a, b) => a + b.qty, 0);
    if (n + qty > ev.capacity) redirect(`/eventos/${id}?error=agotado`);
  }
  let unit = Number(ev.price);
  let typeId: string | null = null;
  let typeName: string | null = null;
  const [tt, typeQuote, extra] = s(f, 'ticket_type', 100).split(':');
  const quotedPrice = tt ? typeQuote : s(f, 'quoted_price', 40);
  if (!quotedPrice || extra !== undefined || !Number.isFinite(Number(quotedPrice))) redirect(`/eventos/${id}?error=precio`);
  if (tt) {
    const { data: ty } = await c.from('ticket_types').select('id,name,price,capacity').eq('id', tt).eq('event_id', id).maybeSingle();
    if (!ty) redirect(`/eventos/${id}`);
    if (ty.capacity) {
      const n = soldList.filter((x) => x.ticket_type_id === ty.id).reduce((a, b) => a + b.qty, 0);
      if (n + qty > ty.capacity) redirect(`/eventos/${id}?error=agotado`);
    }
    unit = Number(ty.price);
    typeId = ty.id as string;
    typeName = ty.name as string;
  }
  if (Number(quotedPrice) !== unit || unit < 0) redirect(`/eventos/${id}?error=precio`);
  const amount = Math.round((unit * qty + Number.EPSILON) * 100) / 100;
  const tcode = code(8);
  const { data: t, error: ticketError } = await c
    .from('tickets')
    .insert({ event_id: id, user_id: se.user.id, qty, amount, code: tcode, status: amount > 0 ? 'reserved' : 'paid', ticket_type_id: typeId, type_name: typeName })
    .select('id')
    .single();
  if (ticketError || !t) {
    const reason = ticketError?.message === 'pichea_event_sold_out' ? 'agotado'
      : ticketError?.message === 'pichea_event_price_changed' ? 'precio' : 'reserva';
    redirect(`/eventos/${id}?error=${reason}`);
  }
  await notify(ev.owner_id as string, `${se.name} reservó ${qty} boleto(s) para ${ev.title}`, '/panel?tab=eventos');
  if (amount > 0) {
    const url = await pay(se.user.id, se.user.email, 'ticket', t.id as string, amount, `${ev.title}${typeName ? ` (${typeName})` : ''} × ${qty}`, `/eventos/${id}`);
    if (url) redirect(url);
  }
  await addPoints(se.user.id, 5);
  redirect(`/boleto/${tcode}`);
}

export async function checkinTicket(f: FormData) {
  const se = await requireSession('/panel/checkin');
  const c = must(db());
  const tc = s(f, 'code', 20).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const { data: b } = tc.startsWith('R') ? await c.from('bookings').select('id,status,guests,checked_in,listings(owner_id)').eq('code', tc).maybeSingle() : { data: null };
  if (b) {
    const owner = (b as unknown as { listings: { owner_id: string } | null }).listings?.owner_id;
    if (owner !== se.user.id && !se.isAdmin) redirect(`/panel/checkin?r=noexiste&c=${tc}`);
    if (b.checked_in) redirect(`/panel/checkin?r=usado&c=${tc}`);
    if (b.status === 'cancelled') redirect(`/panel/checkin?r=cancelado&c=${tc}`);
    await c.from('bookings').update({ checked_in: true, status: 'confirmed' }).eq('id', b.id);
    redirect(`/panel/checkin?r=ok-reserva&c=${tc}&n=${b.guests}`);
  }
  const { data: t } = await c.from('tickets').select('id,status,qty,events(owner_id,title)').eq('code', tc).maybeSingle();
  const ev = (t as unknown as { events: { owner_id: string; title: string } | null } | null)?.events;
  if (!t || (ev?.owner_id !== se.user.id && !se.isAdmin)) redirect(`/panel/checkin?r=noexiste&c=${tc}`);
  if (t.status === 'used') redirect(`/panel/checkin?r=usado&c=${tc}`);
  if (t.status === 'cancelled') redirect(`/panel/checkin?r=cancelado&c=${tc}`);
  const unpaid = t.status === 'reserved';
  await c.from('tickets').update({ status: 'used' }).eq('id', t.id);
  redirect(`/panel/checkin?r=${unpaid ? 'ok-cobrar' : 'ok'}&c=${tc}&n=${t.qty}`);
}

/* ---------------- Pagos y planes ---------------- */

async function pay(userId: string, email: string | null | undefined, kind: string, ref: string, amount: number, name: string, cancelPath: string, monthly?: { metadata: Record<string, string> }) {
  const c = db();
  if (!c) return null;
  const { data: p } = await c
    .from('payments')
    .insert({ user_id: userId, kind, ref, amount, provider: hasStripe() ? 'stripe' : 'manual' })
    .select('id')
    .single();
  if (!p || !hasStripe()) return null;
  return createCheckout({ name, amount, paymentId: p.id as string, email, cancelPath, monthly });
}

export async function buyPlan(f: FormData) {
  const se = await requireSession('/planes');
  const c = must(db());
  const id = s(f, 'listing_id', 100);
  const plan = s(f, 'plan', 20) === 'premium' ? 'premium' : 'pro';
  const { data: l } = await c.from('listings').select('owner_id,name,plan,plan_until').eq('id', id).maybeSingle();
  if (!l || (l.owner_id !== se.user.id && !se.isAdmin)) redirect('/planes?error=negocio');
  // Si ya tiene un cobro mensual activo, se administra desde su panel y no se cobra doble.
  if (hasStripe() && activePlan(l.plan as string, l.plan_until as string | null) !== 'free' && (await findListingSubscription(id))) redirect('/panel?tab=plan&ya=1');
  const st = await getSettings();
  const amount = Number(plan === 'premium' ? st.plan_premium_price : st.plan_pro_price) || 0;
  const label = plan === 'premium' ? 'Premium' : 'Pro';
  const url = await pay(se.user.id, se.user.email, `plan:${plan}`, id, amount, `Pichea ${label} (mensual) — ${l.name}`, '/planes', {
    metadata: { listing_id: id, plan, user_id: se.user.id },
  });
  if (url) redirect(url);
  await notifyAdmins(`${se.name} quiere el plan ${plan} para ${l.name}`, '/admin?tab=pagos');
  redirect('/planes?sinpago=1');
}

/** El dueño para o reanuda el cobro mensual; el plan sigue hasta el fin del mes pagado. */
export async function planRenewal(f: FormData) {
  const se = await requireSession('/panel?tab=plan');
  const c = must(db());
  const id = s(f, 'listing_id', 100);
  const renew = f.get('renew') === 'true';
  const { data: l } = await c.from('listings').select('owner_id,name').eq('id', id).maybeSingle();
  if (!l || (l.owner_id !== se.user.id && !se.isAdmin)) redirect('/panel?tab=plan');
  const sub = await findListingSubscription(id);
  const ok = sub ? await setSubscriptionRenewal(sub.id, renew) : false;
  if (ok) await audit(se.user.email, renew ? 'plan.renew.on' : 'plan.renew.off', id);
  revalidatePath('/panel');
  redirect(`/panel?tab=plan&${ok ? (renew ? 'renueva=1' : 'cancelado=1') : 'error=plan'}`);
}

/** Beneficios que hace el equipo de Pichea: entrevista en Pichea TV (Pro) y contenido de Pichea Agency (Premium). */
export async function requestPlanPerk(f: FormData) {
  const se = await requireSession('/panel?tab=plan');
  const c = must(db());
  const id = s(f, 'listing_id', 100);
  const perk = s(f, 'perk', 20) === 'agency' ? 'agency' : 'tv';
  const { data: l } = await c.from('listings').select('owner_id,name,plan,plan_until').eq('id', id).maybeSingle();
  if (!l || (l.owner_id !== se.user.id && !se.isAdmin)) redirect('/panel?tab=plan');
  const plan = activePlan(l.plan as string, l.plan_until as string | null);
  if (plan === 'free' || (perk === 'agency' && plan !== 'premium')) redirect('/planes?negocio=' + encodeURIComponent(id));
  await notifyAdmins(perk === 'tv' ? `${l.name} (${plan}) pide su entrevista en Pichea TV` : `${l.name} (Premium) pide contenido de Pichea Agency`, '/admin');
  await audit(se.user.email, `plan.perk.${perk}`, id);
  redirect('/panel?tab=plan&pedido=' + perk);
}

export async function adminPayment(f: FormData) {
  const se = await requireAdmin();
  const c = must(db());
  const id = s(f, 'id', 60);
  const action = s(f, 'action', 20);
  if (action === 'paid') await applyPayment(id);
  if (action === 'refunded' || action === 'failed') await c.from('payments').update({ status: action }).eq('id', id);
  await audit(se.user.email, `payment.${action}`, id);
  revalidatePath('/admin');
}

/* ---------------- Admin ---------------- */

export async function adminListing(f: FormData) {
  const se = await requireAdmin();
  const c = must(db());
  const id = s(f, 'id', 100);
  const action = s(f, 'action', 20);
  const patch: Record<string, unknown> = {};
  if (action === 'approve') patch.status = 'approved';
  if (action === 'reject') patch.status = 'rejected';
  if (action === 'feature') {
    const featured = f.get('value') === 'true';
    if (featured) {
      const { data: listing } = await c.from('listings').select('plan,plan_until').eq('id', id).maybeSingle();
      const paidPlanActive = ['pro', 'premium'].includes(String(listing?.plan)) && !!listing?.plan_until && new Date(String(listing.plan_until)).getTime() > Date.now();
      if (!paidPlanActive) return;
    }
    patch.featured = featured;
  }
  if (action === 'verify') patch.verified = f.get('value') === 'true';
  if (!Object.keys(patch).length) return;
  const { data: l } = await c.from('listings').update(patch).eq('id', id).select('owner_id,name').maybeSingle();
  if (l && (action === 'approve' || action === 'reject')) {
    await notify(l.owner_id as string | null, `${l.name}: ${action === 'approve' ? 'publicado y verificado' : 'no aprobado'}`, '/panel');
  }
  await audit(se.user.email, `listing.${action}`, id);
  revalidatePath('/admin');
  revalidatePath('/');
}

export async function adminReview(f: FormData) {
  const se = await requireAdmin();
  const c = must(db());
  const id = s(f, 'id', 60);
  const action = s(f, 'action', 20);
  if (action === 'delete') {
    const {data:media,error:lookupError}=await c.from('review_media').select('id,object_path').eq('review_id',id).maybeSingle();
    if(media){
      const {error}=await c.storage.from(REVIEW_BUCKET).remove([media.object_path]);
      if(error)return;
    } else if(lookupError && !['42P01','PGRST205'].includes(lookupError.code)) return;
    await c.from('reviews').delete().eq('id', id);
  }
  else await c.from('reviews').update({ status: action === 'hide' ? 'hidden' : 'approved' }).eq('id', id);
  await audit(se.user.email, `review.${action}`, id);
  revalidatePath('/admin');
}

export async function adminUser(f: FormData) {
  const se = await requireAdmin();
  const c = must(db());
  const id = s(f, 'id', 60);
  const action = s(f, 'action', 20);
  if (id === se.user.id) return;
  const { data: target } = await c.from('profiles').select('role').eq('id', id).maybeSingle();
  if (target?.role === 'sysadmin' && !se.isSys) return;
  if (action === 'ban') await c.from('profiles').update({ banned: true }).eq('id', id);
  if (action === 'unban') await c.from('profiles').update({ banned: false }).eq('id', id);
  await audit(se.user.email, `user.${action}`, id);
  revalidatePath('/admin');
  revalidatePath('/sistema');
}

/* ---------------- Sistema ---------------- */

export async function setRole(f: FormData) {
  const se = await requireSys();
  const c = must(db());
  const email = s(f, 'email', 120).toLowerCase();
  const role = s(f, 'role', 20) as Role;
  if (!['user', 'business', 'seller', 'admin', 'sysadmin'].includes(role)) return;
  const { data: p } = await c.from('profiles').select('id').ilike('email', email).maybeSingle();
  if (!p) redirect('/sistema?tab=roles&error=noexiste');
  await c.from('profiles').update({ role }).eq('id', p.id);
  await audit(se.user.email, `role.${role}`, email);
  await notify(p.id as string, `Tu rol en Pichea ahora es: ${role}`, '/perfil');
  redirect('/sistema?tab=roles&ok=1');
}

export async function saveSettings(f: FormData) {
  const se = await requireSys();
  const c = must(db());
  const keys = [
    'banner',
    'plan_pro_price',
    'plan_premium_price',
    'boost_price',
    'booking_deposit',
    'commission_pct',
    'feature_marketplace',
    'feature_tasks',
    'feature_events',
    'feature_chat',
    'feature_reviews',
    ...(f.has('business_trial_control') ? ['feature_business_trial'] : []),
    'maintenance',
    'booking_online_pay',
  ];
  const rows = keys.map((k) => ({
    key: k,
    value: k.startsWith('feature_') || k === 'maintenance' || k === 'booking_online_pay' ? (f.get(k) === 'on' ? 'on' : 'off') : s(f, k, 300),
  }));
  await c.from('settings').upsert(rows);
  await audit(se.user.email, 'settings.save');
  revalidatePath('/', 'layout');
  redirect('/sistema?tab=ajustes&ok=1');
}

export async function whoami() {
  const se = await getSession();
  return se ? { id: se.user.id, admin: se.isAdmin } : null;
}

