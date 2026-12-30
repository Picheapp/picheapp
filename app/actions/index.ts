'use server';

import { getRentalType } from '@/lib/rental-types';
import { cleanAreas } from '@/lib/business-areas';
import { ensureAreasColumn } from '@/lib/areas-db';

import { businessTopic, topicAmount } from '@/lib/ai-business-booking';
import { bookingErrorPath, bookingReturnPath } from '@/lib/branded-booking';
import { acceptsPublicBookings } from '@/lib/public-booking';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createAdminClient, createClient, getUser, isAdmin } from '@/lib/supabase/server';
import { slugify } from '@/lib/db';
import { getCategory } from '@/lib/data';
import { addPoints, code as genCode, getSettings, notify } from '@/lib/auth';
import { createCheckout, hasStripe } from '@/lib/stripe';
import { importedBusyDays } from '@/lib/icalImport';
import { isDate, resourceAvailable } from '@/lib/resource-schedule';
import { addDays, fmtSlot, makeSlots, rangePrice, slotInHours, type BookingMode } from '@/lib/booking';
import { weekOf } from '@/lib/hours';

const BGS = ['#E4F2E7', '#E3EEF8', '#E0F4FA', '#F1E8FD', '#FFF4D6', '#FDE8D8', '#FCE7F3'];

function str(f: FormData, k: string, max = 500) {
  return String(f.get(k) ?? '').trim().slice(0, max);
}

export async function signOut() {
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut();
  redirect('/perfil');
}

/** Sale y vuelve a la entrada del admin (para entrar con otra cuenta). */
export async function signOutAdmin() {
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut();
  redirect('/admin/entrar?next=%2Fadmin');
}

export async function createListing(formData: FormData) {
  const supabase = await createClient();
  const user = await getUser();
  if (!supabase || !user) redirect('/entrar?next=/publicar');

  const name = str(formData, 'nombre', 120);
  const category = str(formData, 'categoria', 60);
  const cat = getCategory(category);
  if (!name || !cat) redirect('/publicar?error=datos');

  const id = `${slugify(name)}-${Math.random().toString(36).slice(2, 6)}`;

  // Archivos: el navegador ya los subió a la carpeta del usuario en Storage; aquí solo se aceptan esos enlaces.
  const mine = (u: string) => {
    try {
      const x = new URL(u);
      return x.protocol === 'https:' && x.pathname.includes(`/storage/v1/object/public/listing-photos/${user.id}/`) ? u.slice(0, 400) : null;
    } catch {
      return null;
    }
  };
  const link = (u: string) => (/^https:\/\/[^\s]+$/.test(u) ? u.slice(0, 300) : null);
  const list = (k: string, max: number, ok: (u: string) => string | null) =>
    formData.getAll(k).map((v) => ok(String(v).trim())).filter((x): x is string => Boolean(x)).slice(0, max);
  const handle = (k: string) => {
    const v = str(formData, k, 200).replace(/^@/, '');
    return v ? v.replace(/^https?:\/\/(www\.)?(instagram|facebook|tiktok)\.com\/@?/i, '').replace(/\/$/, '') || null : null;
  };

  let photo_url: string | null = mine(str(formData, 'photo_url', 400));
  const file = formData.get('foto');
  if (!photo_url && file && typeof file === 'object' && 'size' in file && file.size > 0) {
    const f = file as File;
    if (f.size > 4 * 1024 * 1024 || !f.type.startsWith('image/')) redirect('/publicar?error=foto');
    const ext = (f.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = `${user.id}/${id}.${ext}`;
    const { error: upErr } = await supabase.storage.from('listing-photos').upload(path, f, { contentType: f.type, upsert: true });
    if (!upErr) photo_url = supabase.storage.from('listing-photos').getPublicUrl(path).data.publicUrl;
  }
  const gallery = list('gallery', 12, mine).filter((u) => u !== photo_url);
  const videos = [...list('video_file', 4, mine), ...str(formData, 'video_links', 2000).split(/\s+/).map(link).filter((x): x is string => Boolean(x))].slice(0, 8);
  const la = Number(str(formData, 'lat', 20));
  const lo = Number(str(formData, 'lng', 20));
  const gps = Number.isFinite(la) && Number.isFinite(lo) && la > 17.8 && la < 18.6 && lo > -67.4 && lo < -65.2;
  const price = Number(str(formData, 'precio', 12).replace(/[^0-9.]/g, ''));

  const { error } = await supabase.from('listings').insert({
    id,
    owner_id: user.id,
    name,
    type: (cat.slug === 'alquileres' && getRentalType(str(formData, 'subtipo', 40))?.type) || cat.label,
    category: cat.slug,
    town: str(formData, 'pueblo', 80),
    address: str(formData, 'direccion', 200),
    about: str(formData, 'detalles', 1500),
    phone: str(formData, 'telefono', 30) || null,
    whatsapp: str(formData, 'whatsapp', 30) || null,
    website: link(str(formData, 'website', 300)) || (str(formData, 'website', 300) ? link(`https://${str(formData, 'website', 290).replace(/^https?:\/\//, '')}`) : null),
    hours: str(formData, 'horario', 300) || null,
    price_from: Number.isFinite(price) && price > 0 ? Math.round(price * 100) / 100 : null,
    google_url: link(str(formData, 'google_url', 300)),
    instagram: handle('instagram'),
    facebook: handle('facebook'),
    tiktok: handle('tiktok'),
    gallery,
    videos,
    lat: gps ? la : null,
    lng: gps ? lo : null,
    bookable: formData.get('reservas') === 'on',
    claimed: true,
    photo_url,
    bg: BGS[Math.floor(Math.random() * BGS.length)],
  });
  if (error) {
    console.error('createListing', error);
    redirect('/publicar?error=guardar');
  }
  // Herramientas que escogió ("¿Qué quieres hacer en Pichea?"). Va aparte para que el negocio se guarde aunque falle esto.
  const areas = cleanAreas(formData.getAll('modulos'));
  if (areas.length && !(await ensureAreasColumn())) {
    const admin = createAdminClient();
    if (admin) await admin.from('listings').update({ modules: areas }).eq('id', id).eq('owner_id', user.id);
  }
  revalidatePath('/panel');
  redirect('/panel?nuevo=1');
}

export async function createBooking(formData: FormData) {
  const listingId = str(formData, 'listing_id', 80);
  const date = str(formData, 'date', 10);
  const topic = businessTopic(listingId, formData.get('ai_topic'));
  const profile = bookingReturnPath(listingId, formData.get('vista_reserva'));
  const returnPath = topic ? profile + (profile.includes('?') ? '&' : '?') + 'ai=' + topic.id : profile;
  const supabase = await createClient();
  const user = await getUser();
  const admin = createAdminClient();
  if (!supabase || !user || !admin) redirect(`/entrar?next=${encodeURIComponent(topic ? returnPath + "#informacion" : returnPath)}`);
  if (!isDate(date) || date < new Date(Date.now() - 864e5).toISOString().slice(0, 10)) redirect(bookingErrorPath(returnPath, 'fecha'));

  const { data: l } = await admin
    .from('listings')
    .select('status,bookable,owner_id,name,booking_mode,slot_minutes,open_hour,close_hour,price_day,price_weekend,price_from,extras,ical_import,week_hours,hours,limit_to_hours,services')
    .eq('id', listingId)
    .maybeSingle();
  if (!l) redirect('/');
  if (!acceptsPublicBookings(l)) redirect(bookingErrorPath(returnPath, 'reservas-no-disponibles'));
  const mode = (l.booking_mode as BookingMode) || 'day';

  let time: string | null = null;
  let nights: number | null = null;
  let end_date: string | null = null;
  let amount: number | null = null;
  let resource_id: string | null = null;
  let resource_name: string | null = null;
  const rid = str(formData, 'resource_id', 60);
  if (rid && !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(rid)) redirect(bookingErrorPath(returnPath,'recurso'));

  if (mode === 'slot') {
    time = str(formData, 'time', 5);
    if (!makeSlots(l.open_hour, l.close_hour, l.slot_minutes).includes(time)) redirect(bookingErrorPath(returnPath, 'hora'));
    const [scheduled, existing] = await Promise.all([
      admin.from('resources').select('id,name,booking_schedule').eq('listing_id',listingId).eq('active',true).order('sort').order('id'),
      admin.from('bookings').select('resource_id').eq('listing_id',listingId).eq('date',date).eq('time',time).neq('status','cancelled'),
    ]);
    if (existing.error) redirect(bookingErrorPath(returnPath,'reserva'));
    const scheduleColumnMissing = scheduled.error &&
      ['42703','PGRST204'].includes(scheduled.error.code) &&
      scheduled.error.message.includes('booking_schedule');
    const legacy = scheduleColumnMissing
      ? await admin.from('resources').select('id,name').eq('listing_id',listingId).eq('active',true).order('sort').order('id')
      : null;
    if ((scheduled.error && !legacy) || legacy?.error) redirect(bookingErrorPath(returnPath,'reserva'));
    const active = legacy ? (legacy.data || []).map(r=>({...r, booking_schedule:null})) : scheduled.data || [];
    const booked = existing.data || [];
    const used=new Set(booked.map(b=>b.resource_id).filter(Boolean));
    const eligible=active.filter(r=>resourceAvailable(r.booking_schedule,date,time!,l.slot_minutes));
    const unassigned=booked.filter(b=>!b.resource_id).length;
    const free=eligible.filter(r=>!used.has(r.id));
    const selected=rid?free.find(r=>r.id===rid):free[0];
    if (rid && !selected) redirect(bookingErrorPath(returnPath,'recurso'));
    if (active.length ? free.length<=unassigned : booked.length>0) redirect(bookingErrorPath(returnPath,'ocupado'));
    if (selected && (rid || active.some(r=>r.booking_schedule!=null))) {
      resource_id=selected.id; resource_name=selected.name;
    }
    amount = l.price_from ? Number(l.price_from) : null;
  } else if (mode === 'range') {
    nights = Math.max(1, Math.min(30, Number(formData.get('nights') || 1)));
    end_date = addDays(date, nights);
    const { data: clash } = await admin
      .from('bookings')
      .select('id')
      .eq('listing_id', listingId)
      .eq('status', 'confirmed')
      .lt('date', end_date)
      .or(`end_date.gt.${date},and(end_date.is.null,date.gte.${date})`)
      .limit(1);
    if (clash && clash.length) redirect(bookingErrorPath(returnPath, 'ocupado'));
    amount = rangePrice(date, nights, l.price_day ? Number(l.price_day) : null, l.price_weekend ? Number(l.price_weekend) : null);
  } else {
    amount = l.price_from ? Number(l.price_from) : null;
  }

  // Limitar reservas al horario del negocio (opcional por negocio)
  if (l.limit_to_hours) {
    const week = weekOf(l);
    if (week) {
      const span = nights ? Array.from({ length: nights }, (_, i) => addDays(date, i)) : [date];
      if (span.some((d) => !week[new Date(`${d}T12:00:00Z`).getUTCDay()])) redirect(bookingErrorPath(returnPath, 'cerrado'));
      if (time && !slotInHours(week[new Date(`${date}T12:00:00Z`).getUTCDay()], time, l.slot_minutes)) redirect(bookingErrorPath(returnPath, 'hora'));
    }
  }

  // Días bloqueados por calendarios externos (Airbnb, Booking, Google)
  if (mode !== 'slot' && l.ical_import) {
    const ext = await importedBusyDays(l.ical_import);
    const span = nights ? Array.from({ length: nights }, (_, i) => addDays(date, i)) : [date];
    if (span.some((d) => ext.includes(d))) redirect(bookingErrorPath(returnPath, 'ocupado'));
  }

  // Servicio escogido en el paso 1: su precio manda (citas y reservas por día).
  const svcName = str(formData, 'service', 80);
  const svcList = (Array.isArray(l.services) ? l.services : []) as { name: string; price: number | null }[];
  const svc = svcName ? svcList.find((x) => x && x.name === svcName) : undefined;
  if (svc && mode !== 'range' && svc.price != null && Number.isFinite(Number(svc.price))) amount = Number(svc.price);
  // Pichea Marketing: la llamada es gratis y el Super Pack tiene su propio precio.
  const fixed = topic && !svc ? topicAmount(topic.id) : undefined;
  if (fixed !== undefined) amount = fixed;

  // Extras (limpieza, equipo, decoración…)
  const offered = (Array.isArray(l.extras) ? l.extras : []) as { name: string; price: number }[];
  const chosen = offered.filter((_, i) => formData.get(`extra_${i}`) === 'on');
  if (chosen.length) amount = Math.round(((amount || 0) + chosen.reduce((n, x) => n + Number(x.price || 0), 0)) * 100) / 100;

  // Recurso escogido (empleado, sala o equipo): no puede estar ocupado a esa hora/fecha.
  if (rid && mode !== 'slot') {
    const { data: rs } = await admin.from('resources').select('id,name').eq('id', rid).eq('listing_id', listingId).eq('active', true).maybeSingle();
    if (!rs) redirect(bookingErrorPath(returnPath,'recurso'));
    {
      let q = admin.from('bookings').select('id').eq('resource_id', rs.id).eq('date', date).neq('status', 'cancelled');
      if (time) q = q.eq('time', time);
      const { data: clash } = await q.limit(1);
      if (clash && clash.length) redirect(bookingErrorPath(returnPath, 'recurso'));
      resource_id = rs.id as string;
      resource_name = rs.name as string;
    }
  }

  // Cupón
  let coupon: string | null = str(formData, 'coupon', 30).toUpperCase() || null;
  let discount: number | null = null;
  let couponCounter: {id:string; uses:number} | null = null;
  if (coupon) {
    const today = new Date().toISOString().slice(0, 10);
    const { data: cp } = await admin.from('coupons').select('*').eq('listing_id', listingId).eq('code', coupon).eq('active', true).maybeSingle();
    if (!cp || (cp.expires && cp.expires < today) || (cp.max_uses && cp.uses >= cp.max_uses)) redirect(bookingErrorPath(returnPath, 'cupon'));
    if (amount) {
      discount = Math.round(amount * cp.percent) / 100;
      amount = Math.round((amount - discount) * 100) / 100;
    }
    couponCounter={id:cp.id, uses:cp.uses};
  } else coupon = null;

  const code = `R${genCode(7)}`;
  const userNote = str(formData, 'note', 500);
  const noteIn = topic ? ['AI Business · ' + topic.name, userNote].filter(Boolean).join(' — ') : userNote;
  const { data: bk, error } = await supabase.from('bookings').insert({
    resource_id,
    resource_name,
    listing_id: listingId,
    user_id: user.id,
    user_email: user.email ?? null,
    date,
    time,
    nights,
    end_date,
    amount,
    coupon,
    discount,
    code,
    extras: chosen.length ? chosen : null,
    guests: Math.max(1, Math.min(50, Number(formData.get('guests') || 1))),
    note: (svc ? `Servicio: ${svc.name}${noteIn ? `. ${noteIn}` : ''}` : noteIn).slice(0, 600) || null,
  }).select('id').single();
  if (error) {
    if (error.message === 'pichea_booking_capacity') redirect(bookingErrorPath(returnPath,'ocupado'));
    if (error.message === 'pichea_booking_unavailable') redirect(bookingErrorPath(returnPath,'reservas-no-disponibles'));
    console.error('createBooking', error);
    redirect(bookingErrorPath(returnPath, 'reserva'));
  }
  if (couponCounter) {
    await admin.from('coupons').update({ uses: couponCounter.uses + 1 }).eq('id', couponCounter.id).eq('uses', couponCounter.uses);
  }
  const when = time ? `${date} ${fmtSlot(time)}` : nights ? `${date} (${nights} noche${nights > 1 ? 's' : ''})` : date;
  await notify(l.owner_id as string | null, `Nueva reserva: ${when} en ${l.name}`, '/panel?tab=reservas');
  revalidatePath('/perfil');
  // Pago con tarjeta en el último paso (solo si el admin lo encendió y hay Stripe).
  if (str(formData, 'pay', 10) === 'card' && amount && amount > 0 && bk?.id && hasStripe()) {
    const st = await getSettings();
    if (st.booking_online_pay === 'on') {
      const { data: pay } = await admin.from('payments').insert({ user_id: user.id, kind: 'booking', ref: bk.id, amount, provider: 'stripe' }).select('id').single();
      if (pay) {
        const url = await createCheckout({ name: `Reserva en ${l.name} (${when})`, amount, paymentId: pay.id as string, email: user.email ?? undefined, cancelPath: '/perfil?tab=reservas&reserva=ok' });
        if (url) redirect(url);
      }
    }
  }
  redirect('/perfil?tab=reservas&reserva=ok');
}

export async function setBookingStatus(formData: FormData) {
  const id = str(formData, 'id', 60);
  const status = str(formData, 'status', 20);
  if (!['confirmed', 'cancelled'].includes(status)) return;
  const user = await getUser();
  const admin = createAdminClient();
  if (!user || !admin) redirect('/entrar?next=/panel');

  // Solo el dueño del negocio (o el cliente cancelando la suya) puede cambiarla.
  const { data: b } = await admin.from('bookings').select('id,user_id,listing_id,status,listings(owner_id)').eq('id', id).maybeSingle();
  if (!b || b.status === status) return;
  const owner = (b as unknown as { listings: { owner_id: string | null } | null }).listings?.owner_id;
  let isOwner = owner === user.id;
  if (!isOwner && user.email) {
    const { data: tm } = await admin.from('listing_team').select('listing_id').eq('listing_id', b.listing_id as string).eq('email', user.email.toLowerCase()).maybeSingle();
    isOwner = Boolean(tm);
  }
  const isCustomerCancel = b.user_id === user.id && status === 'cancelled';
  if (!isOwner && !isCustomerCancel && !isAdmin(user.email)) return;

  const { data: saved, error: statusError } = await admin.from('bookings').update({ status }).eq('id', id).eq('status',b.status).select('id').maybeSingle();
  if (statusError || !saved) {
    // Do not notify or award points if capacity rejected a reopened appointment.
    if (statusError) console.error('[booking] status not updated:', statusError.code);
    return;
  }
  if (isOwner && b.user_id !== user.id) {
    await notify(b.user_id as string, status === 'confirmed' ? '¡Tu reserva fue confirmada!' : 'Tu reserva fue cancelada por el negocio.', '/perfil?tab=reservas');
    if (status === 'confirmed') await addPoints(b.user_id as string, 20);
  }
  revalidatePath('/panel');
  revalidatePath('/perfil');
}

export async function adminUpdateListing(formData: FormData) {
  const user = await getUser();
  if (!user || !isAdmin(user.email)) redirect('/perfil');
  const admin = createAdminClient();
  if (!admin) return;

  const id = str(formData, 'id', 80);
  const action = str(formData, 'action', 20);
  const patch: Record<string, unknown> = {};
  if (action === 'approve') Object.assign(patch, { status: 'approved', verified: true });
  if (action === 'reject') Object.assign(patch, { status: 'rejected' });
  if (action === 'feature') patch.featured = formData.get('value') === 'true';
  if (action === 'verify') patch.verified = formData.get('value') === 'true';
  if (Object.keys(patch).length === 0) return;

  await admin.from('listings').update(patch).eq('id', id);
  revalidatePath('/admin');
  revalidatePath('/');
}
