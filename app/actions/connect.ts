'use server';

import { notFound, redirect } from 'next/navigation';
import { audit, db, requireSession, requireSys } from '@/lib/auth';
import { createConnectSubscriptionTest, connectStripeTestConfig } from '@/lib/connect-checkout-test';
import { connectEnabled, draftFromForm, validCardId, validSlug, value } from '@/lib/connect-server';

const ownerPage = '/panel/connect',
  adminPage = '/sistema/connect';
const error = (page: string, msg: string) => redirect(page + '?error=' + encodeURIComponent(msg));
const done = (page: string, msg: string) =>
  redirect(page + (page.includes('?') ? '&' : '?') + 'ok=' + encodeURIComponent(msg));
function guard() {
  if (!connectEnabled()) notFound();
}

export async function saveConnectCard(f: FormData) {
  guard();
  const s = await requireSession(ownerPage);
  const c = db(),
    listing = value(f, 'listing_id', 120),
    id = value(f, 'id', 36),
    draft = draftFromForm(f);
  if (!c || !listing || !draft || (id && !validCardId(id)))
    return error(ownerPage, 'Revisa el nombre, el enlace y los datos de contacto.');
  if (['manager', 'employee'].includes(value(f, 'card_kind')) && !value(f, 'member_email', 254))
    return error(ownerPage, 'Selecciona a una persona del equipo para esta tarjeta.');
  const r = await c.rpc('digital_save', {
    p_listing_id: listing,
    p_card_id: id || null,
    p_actor: s.user.id,
    p_data: { ...draft, card_kind: value(f, 'card_kind'), member_email: value(f, 'member_email', 254) },
  });
  if (r.error || !r.data)
    return error(
      ownerPage,
      'No se guardó. Verifica que el negocio tenga Digital Card activo y que el enlace no esté repetido.',
    );
  done(
    ownerPage + '?listing=' + encodeURIComponent(listing),
    'Tarjeta guardada como borrador. Publícala cuando esté lista.',
  );
}

export async function setConnectVisibility(f: FormData) {
  guard();
  const s = await requireSession(ownerPage);
  const c = db(),
    listing = value(f, 'listing_id', 120),
    id = value(f, 'id', 36),
    publish = value(f, 'visibility', 10);
  if (!c || !listing || !validCardId(id) || !['public', 'private'].includes(publish))
    return error(ownerPage, 'No se pudo actualizar la tarjeta.');
  const r = await c.rpc('connect_set_visibility', {
    p_listing_id: listing,
    p_card_id: id,
    p_actor: s.user.id,
    p_publish: publish === 'public',
  });
  if (r.error || r.data !== true)
    return error(ownerPage, 'No se actualizó. Verifica el estado de tu listing y los cupos del plan.');
  done(
    ownerPage + '?listing=' + encodeURIComponent(listing),
    publish === 'public' ? 'Tarjeta publicada.' : 'Tarjeta desactivada.',
  );
}

export async function configureConnectPilot(f: FormData) {
  guard();
  const s = await requireSys();
  const c = db(),
    listing = value(f, 'listing_id', 120),
    slug = value(f, 'slug', 60),
    enabled = value(f, 'enabled', 6) === 'yes';
  const seats = Number(value(f, 'max_active_cards', 7));
  if (
    !c ||
    !listing ||
    !validSlug(slug) ||
    slug === 'c' ||
    !Number.isInteger(seats) ||
    seats < 1 ||
    seats > 1000
  )
    return error(adminPage, 'Revisa el listing, el acceso y el límite de tarjetas.');
  const r = await c.rpc('connect_configure_pilot', {
    p_listing_id: listing,
    p_slug: slug,
    p_limit: seats,
    p_enabled: enabled,
  });
  if (r.error || r.data !== true)
    return error(adminPage, 'No se guardó. Verifica el listing, el cupo y que el enlace no esté repetido.');
  await audit(s.user.email, 'connect.pilot.configure', listing);
  done(adminPage, 'Acceso de Digital Card actualizado. No hubo cobros.');
}

export async function updateConnectPlan(f: FormData) {
  guard();
  const s = await requireSys();
  const c = db(),
    slug = value(f, 'slug', 60),
    label = value(f, 'label', 60),
    visible = value(f, 'visible', 5) === 'yes';
  const raw = value(f, 'monthly_dollars', 16);
  const seats = Number(value(f, 'max_active_cards', 7));
  const cents = raw && /^\d+(\.\d{1,2})?$/.test(raw) ? Math.round(Number(raw) * 100) : null;
  if (
    !c ||
    !validSlug(slug) ||
    !label ||
    (slug !== 'enterprise' &&
      (!Number.isInteger(seats) ||
        seats < 1 ||
        seats > 1000 ||
        cents === null ||
        cents < 100 ||
        cents > 1000000))
  )
    return error(adminPage, 'Revisa nombre, cupos y precio.');
  const r = await c
    .from('connect_plans')
    .update({
      label,
      visible,
      max_active_cards: slug === 'enterprise' ? null : seats,
      monthly_cents: slug === 'enterprise' ? null : cents,
    })
    .eq('slug', slug)
    .select('slug')
    .maybeSingle();
  if (r.error || !r.data) return error(adminPage, 'No se guardó el plan.');
  await audit(s.user.email, 'connect.catalog.configure', slug);
  done(adminPage, 'Cambios guardados. No se modificaron suscripciones existentes.');
}

export async function startConnectSubscriptionTest(f: FormData) {
  guard();
  if (!connectStripeTestConfig()) notFound();
  const s = await requireSession(ownerPage);
  const c = db(),
    listing = value(f, 'listing_id', 120),
    plan = value(f, 'plan', 60);
  if (!c || !listing || !validSlug(plan)) return error(ownerPage, 'Escoge un negocio y un plan válidos.');
  const [owned, catalog] = await Promise.all([
    c
      .from('listings')
      .select('id')
      .eq('id', listing)
      .eq('owner_id', s.user.id)
      .eq('status', 'approved')
      .maybeSingle(),
    c
      .from('connect_plans')
      .select('slug,label,monthly_cents')
      .eq('slug', plan)
      .eq('visible', true)
      .maybeSingle(),
  ]);
  if (!owned.data || !catalog.data || catalog.data.monthly_cents === null)
    return error(ownerPage, 'El listing o el plan no está disponible para la prueba.');
  const url = await createConnectSubscriptionTest({
    ...catalog.data,
    listing_id: owned.data.id,
    owner_id: s.user.id,
  });
  if (!url) return error(ownerPage, 'No se pudo abrir el checkout de prueba.');
  redirect(url);
}
