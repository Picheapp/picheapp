import { db, notify } from '@/lib/auth';
import { getSubscription, subscriptionPeriodEnd, type StripeCheckoutSession } from '@/lib/stripe';

/** Aplica el pago y sus efectos en una sola transacción de Postgres. */
export async function applyPayment(paymentId: string, providerRef?: string): Promise<boolean> {
  const c = db();
  if (!c) throw new Error('Supabase no está configurado para procesar pagos.');
  const { data, error } = await c.rpc('pichea_apply_payment', {
    p_payment_id: paymentId,
    p_provider_ref: providerRef ?? null,
  });
  if (error) {
    console.error('[payments] apply failed:', error.message);
    throw new Error('No se pudo aplicar el pago.');
  }
  return data === true;
}

/** Solo cumple sesiones pagadas que coinciden con una compra Stripe pendiente en Pichea. */
export async function applyStripeCheckout(session: StripeCheckoutSession): Promise<boolean> {
  if (
    session.status !== 'complete' ||
    (session.mode !== 'payment' && session.mode !== 'subscription') ||
    session.payment_status !== 'paid' ||
    !session.id ||
    !session.client_reference_id ||
    session.metadata?.payment_id !== session.client_reference_id ||
    session.amount_total == null ||
    !session.currency ||
    session.currency.toLowerCase() !== 'usd'
  ) return false;

  const c = db();
  if (!c) throw new Error('Supabase no está configurado para procesar pagos.');
  const { data: payment, error } = await c
    .from('payments')
    .select('id,kind,amount,currency,provider,status,provider_ref')
    .eq('id', session.client_reference_id)
    .maybeSingle();
  if (error) {
    console.error('[payments] checkout lookup failed:', error.message);
    throw new Error('No se pudo validar el pago.');
  }
  if (!payment || payment.provider !== 'stripe') return false;
  // Solo las membresías se cobran como suscripción mensual.
  if (session.mode === 'subscription' && !String(payment.kind || '').startsWith('plan:')) return false;

  if (payment.status === 'paid') return payment.provider_ref === session.id;
  if (payment.status !== 'pending') return false;
  if (payment.currency?.toLowerCase() !== session.currency.toLowerCase()) return false;
  if (Math.round(Number(payment.amount) * 100) !== session.amount_total) return false;

  await applyPayment(payment.id as string, session.id);

  // Another Stripe event or the return page may have won the atomic payment update.
  const { data: confirmed, error: confirmError } = await c
    .from('payments')
    .select('status,provider_ref')
    .eq('id', payment.id)
    .maybeSingle();
  if (confirmError) {
    console.error('[payments] checkout confirmation failed:', confirmError.message);
    throw new Error('No se pudo confirmar el pago.');
  }
  const ok = confirmed?.status === 'paid' && confirmed.provider_ref === session.id;
  // Mensual: el plan dura hasta el próximo cobro (más un día de margen), no 30 días fijos.
  if (ok && session.mode === 'subscription' && typeof session.subscription === 'string') {
    const sub = await getSubscription(session.subscription);
    const end = sub ? subscriptionPeriodEnd(sub) : null;
    const listingId = sub?.metadata?.listing_id;
    if (end && listingId) await c.from('listings').update({ plan_until: new Date((end + 86400) * 1000).toISOString() }).eq('id', listingId);
  }
  return ok;
}


/** Activa una campaña de anuncio desde hoy por los días comprados. */
export async function activateAd(id: string) {
  const c = db();
  if (!c) return;
  const { data: ad } = await c.from('ad_campaigns').select('days,owner_id,headline').eq('id', id).maybeSingle();
  if (!ad) return;
  const start = new Date().toISOString().slice(0, 10);
  const end = new Date(Date.now() + Number(ad.days) * 864e5).toISOString().slice(0, 10);
  await c.from('ad_campaigns').update({ status: 'active', starts: start, ends: end }).eq('id', id);
  await notify(ad.owner_id as string, `Tu anuncio "${ad.headline}" está activo hasta ${end}`, '/panel/anuncios');
}


export type StripeInvoice = {
  id: string;
  status?: string | null;
  billing_reason?: string | null;
  amount_paid?: number | null;
  currency?: string | null;
  subscription?: string | null;
  parent?: { subscription_details?: { subscription?: string | null } | null } | null;
  lines?: { data?: { period?: { end?: number | null } | null }[] } | null;
};

function invoiceSubscription(inv: StripeInvoice) {
  return inv.subscription || inv.parent?.subscription_details?.subscription || null;
}

/** Cobro mensual de una membresía: extiende el plan hasta el fin del mes pagado y lo anota en pagos. */
export async function applyPlanRenewal(inv: StripeInvoice): Promise<boolean> {
  // El primer cobro lo confirma Checkout; aquí solo van las renovaciones.
  if (inv.billing_reason !== 'subscription_cycle' || inv.status !== 'paid' || !inv.id) return false;
  const subId = invoiceSubscription(inv);
  if (!subId) return false;
  const c = db();
  if (!c) throw new Error('Supabase no está configurado para procesar pagos.');
  const { data: seen } = await c.from('payments').select('id').eq('provider_ref', inv.id).maybeSingle();
  if (seen) return true;
  const sub = await getSubscription(subId);
  const meta = sub?.metadata || {};
  const listingId = meta.listing_id;
  const plan = meta.plan === 'premium' ? 'premium' : meta.plan === 'pro' ? 'pro' : null;
  if (!sub || !listingId || !plan) return false;
  const end = subscriptionPeriodEnd(sub) ?? inv.lines?.data?.[0]?.period?.end ?? null;
  if (!end) return false;
  // Un día de margen por si el cobro llega tarde.
  const until = new Date((end + 86400) * 1000).toISOString();
  const { data: l } = await c.from('listings').select('owner_id,name').eq('id', listingId).maybeSingle();
  await c.from('listings').update({ plan, plan_until: until, featured: true }).eq('id', listingId);
  await c.from('payments').insert({
    user_id: meta.user_id || l?.owner_id || null, kind: `plan:${plan}`, ref: listingId,
    amount: Number(inv.amount_paid || 0) / 100, currency: (inv.currency || 'usd').toLowerCase(),
    provider: 'stripe', provider_ref: inv.id, status: 'paid',
  });
  if (l?.owner_id) await notify(l.owner_id as string, `Renovamos tu plan ${plan === 'premium' ? 'Premium' : 'Pro'} de ${l.name}`, '/panel?tab=plan');
  return true;
}

/** Cobro mensual fallido: avisa al dueño para que actualice su tarjeta. */
export async function notifyPlanPaymentFailed(inv: StripeInvoice): Promise<void> {
  const subId = invoiceSubscription(inv);
  if (!subId) return;
  const sub = await getSubscription(subId);
  const listingId = sub?.metadata?.listing_id;
  const c = db();
  if (!listingId || !c) return;
  const { data: l } = await c.from('listings').select('owner_id,name').eq('id', listingId).maybeSingle();
  if (l?.owner_id) await notify(l.owner_id as string, `No pudimos cobrar el plan de ${l.name}. Revisa tu tarjeta para no perder los beneficios.`, '/panel?tab=plan');
}
