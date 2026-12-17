import { db, notify } from '@/lib/auth';
import type { StripeCheckoutSession } from '@/lib/stripe';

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
    session.mode !== 'payment' ||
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
    .select('id,amount,currency,provider,status,provider_ref')
    .eq('id', session.client_reference_id)
    .maybeSingle();
  if (error) {
    console.error('[payments] checkout lookup failed:', error.message);
    throw new Error('No se pudo validar el pago.');
  }
  if (!payment || payment.provider !== 'stripe') return false;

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
  return confirmed?.status === 'paid' && confirmed.provider_ref === session.id;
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

