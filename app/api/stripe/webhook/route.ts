import { NextResponse } from 'next/server';
import { applyPlanRenewal, applyStripeCheckout, notifyPlanPaymentFailed, type StripeInvoice } from '@/lib/payments';
import { hasStripeWebhook, verifyStripeSignature, type StripeWebhookEvent } from '@/lib/stripe';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 1_000_000;
const PAYMENT_EVENTS = new Set(['checkout.session.completed', 'checkout.session.async_payment_succeeded']);

export async function POST(req: Request) {
  if (!hasStripeWebhook()) {
    console.error('[stripe] webhook rejected: STRIPE_WEBHOOK_SECRET is missing');
    return NextResponse.json({ error: 'Webhook no configurado' }, { status: 503 });
  }

  const contentLength = Number(req.headers.get('content-length') || 0);
  if (contentLength > MAX_BODY_BYTES) return NextResponse.json({ error: 'Solicitud demasiado grande' }, { status: 413 });

  const raw = await req.text();
  if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) return NextResponse.json({ error: 'Solicitud demasiado grande' }, { status: 413 });

  if (!verifyStripeSignature(raw, req.headers.get('stripe-signature'))) {
    return NextResponse.json({ error: 'Firma de Stripe inválida' }, { status: 400 });
  }

  let event: StripeWebhookEvent;
  try {
    event = JSON.parse(raw) as StripeWebhookEvent;
  } catch {
    return NextResponse.json({ error: 'Evento inválido' }, { status: 400 });
  }

  if (!event || typeof event.id !== 'string' || typeof event.type !== 'string' || !event.data?.object) {
    return NextResponse.json({ error: 'Evento inválido' }, { status: 400 });
  }

  if (['invoice.paid','invoice.payment_failed','customer.subscription.deleted','customer.subscription.updated','checkout.session.completed','checkout.session.expired'].includes(event.type)) {
    try {
      const {membershipEvent}=await import('@/lib/agenda/membership');
      if(await membershipEvent(event.type,event.data.object as unknown as Parameters<typeof membershipEvent>[1]))return NextResponse.json({received:true});
    } catch {
      return NextResponse.json({error:'Membresía pendiente de conciliación'},{status:500});
    }
  }
  if (event.data.object.metadata?.agenda_receipt && (PAYMENT_EVENTS.has(event.type) || event.type === 'checkout.session.expired')) {
    try {
      const { settleAgenda } = await import('@/lib/agenda/server');
      await settleAgenda(event.type, event.data.object);
      return NextResponse.json({ received: true });
    } catch {
      return NextResponse.json({ error: 'Cita pendiente de conciliación' }, { status: 500 });
    }
  }

  if (event.type === 'invoice.paid' || event.type === 'invoice.payment_failed') {
    const inv = event.data.object as unknown as StripeInvoice;
    if (!inv || typeof inv.id !== 'string') return NextResponse.json({ error: 'Factura inválida' }, { status: 400 });
    try {
      if (event.type === 'invoice.paid') await applyPlanRenewal(inv);
      else await notifyPlanPaymentFailed(inv);
      return NextResponse.json({ received: true });
    } catch (error) {
      console.error('[stripe] invoice processing failed:', error instanceof Error ? error.message : String(error));
      return NextResponse.json({ error: 'No se pudo procesar la factura' }, { status: 500 });
    }
  }

  if (!PAYMENT_EVENTS.has(event.type)) return NextResponse.json({ received: true });

  const session = event.data.object;
  if (!session || typeof session.id !== 'string') return NextResponse.json({ error: 'Sesión inválida' }, { status: 400 });

  // completed puede ser aún "unpaid" para métodos demorados; Stripe enviará async_payment_succeeded.
  if (session.payment_status !== 'paid') return NextResponse.json({ received: true });

  try {
    const applied = await applyStripeCheckout(session);
    if (!applied) console.error(`[stripe] signed event ${event.id} did not match a pending Pichea payment`);
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('[stripe] webhook processing failed:', error instanceof Error ? error.message : String(error));
    return NextResponse.json({ error: 'No se pudo procesar el pago' }, { status: 500 });
  }
}
