import { saleBreakdown } from './serviceFee';
import { createHmac, timingSafeEqual } from 'node:crypto';

// Stripe por REST (sin SDK). Se activa cuando existe STRIPE_SECRET_KEY en Vercel.
const KEY = () => process.env.STRIPE_SECRET_KEY || '';
const WEBHOOK_SECRET = () => (process.env.STRIPE_WEBHOOK_SECRET || '').trim();

export type StripeCheckoutSession = {
  id: string;
  status?: string | null;
  mode?: string | null;
  payment_status: string;
  client_reference_id: string | null;
  amount_total: number | null;
  currency: string | null;
  metadata?: Record<string, string> | null;
};

export type StripeWebhookEvent = {
  id: string;
  type: string;
  data: { object: StripeCheckoutSession };
};

export const hasStripe = () => Boolean(KEY());
export const hasStripeWebhook = () => WEBHOOK_SECRET().startsWith('whsec_');

export function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return 'https://pichea-app.vercel.app';
}

// Solo el servidor vincula usuarios con cuentas de Stripe verificadas.
export function merchantDestination(owner?: string | null): string | undefined {
  if (!hasStripe() || !owner || process.env.STRIPE_CONNECT_ENABLED !== 'true') return;
  const accounts = JSON.parse(process.env.STRIPE_CONNECT_ACCOUNTS || '{}');
  const id = accounts[owner];
  return typeof id === 'string' && /^acct_[a-zA-Z0-9]+$/.test(id) ? id : undefined;
}

/** Crea una sesión de Stripe Checkout y devuelve su URL. */
export async function createCheckout(opts: {
  name: string;
  amount: number; // dólares
  destination?: string;
  qty?: number;
  paymentId: string;
  email?: string | null;
  cancelPath: string;
}): Promise<string | null> {
  if (!hasStripe() || !Number.isFinite(opts.amount) || opts.amount <= 0 || !opts.paymentId) return null;
  const p = new URLSearchParams();
  p.set('mode', 'payment');
  p.set('success_url', `${siteUrl()}/pago/exito?session_id={CHECKOUT_SESSION_ID}`);
  p.set('cancel_url', `${siteUrl()}${opts.cancelPath}`);
  p.set('client_reference_id', opts.paymentId);
  p.set('metadata[payment_id]', opts.paymentId);
  if (opts.destination) {
    const { fee } = saleBreakdown(opts.amount * (opts.qty || 1));
    p.set('payment_intent_data[transfer_data][destination]', opts.destination);
    p.set('metadata[merchant_account]', opts.destination);
    if (fee > 0) {
      p.set('payment_intent_data[application_fee_amount]', String(fee));
      p.set('line_items[1][quantity]', '1');
      p.set('line_items[1][price_data][currency]', 'usd');
      p.set('line_items[1][price_data][unit_amount]', String(fee));
      p.set('line_items[1][price_data][product_data][name]', 'Servicio Pichea (10%)');
    }
  }
  if (opts.email) p.set('customer_email', opts.email);
  p.set('line_items[0][quantity]', String(opts.qty || 1));
  p.set('line_items[0][price_data][currency]', 'usd');
  p.set('line_items[0][price_data][unit_amount]', String(Math.round(opts.amount * 100)));
  p.set('line_items[0][price_data][product_data][name]', opts.name.slice(0, 120));

  try {
    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${KEY()}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Idempotency-Key': `pichea-checkout-${opts.paymentId}`,
      },
      body: p.toString(),
      cache: 'no-store',
    });
    if (!res.ok) {
      console.error('[stripe] checkout creation failed:', res.status, (await res.text()).slice(0, 500));
      return null;
    }
    const j = (await res.json()) as { url?: string };
    return j.url || null;
  } catch (error) {
    console.error('[stripe] checkout request failed:', error instanceof Error ? error.message : String(error));
    return null;
  }
}

export async function getCheckout(id: string): Promise<StripeCheckoutSession | null> {
  if (!hasStripe() || !/^cs_[A-Za-z0-9_]+$/.test(id)) return null;
  try {
    const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${id}`, {
      headers: { Authorization: `Bearer ${KEY()}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return (await res.json()) as StripeCheckoutSession;
  } catch (error) {
    console.error('[stripe] checkout lookup failed:', error instanceof Error ? error.message : String(error));
    return null;
  }
}

/** Comprueba Stripe-Signature sobre el cuerpo original (t=timestamp, v1=HMAC-SHA256). */
export function verifyStripeSignature(payload: string, signature: string | null, now = Date.now()): boolean {
  const secret = WEBHOOK_SECRET();
  if (!secret.startsWith('whsec_') || !signature || !payload) return false;

  const fields = signature.split(',').map((part) => part.trim().split('=', 2) as [string, string]);
  const timestamp = fields.find(([key]) => key === 't')?.[1];
  if (!timestamp || !/^\d+$/.test(timestamp)) return false;
  const seconds = Number(timestamp);
  if (!Number.isSafeInteger(seconds) || Math.abs(Math.floor(now / 1000) - seconds) > 300) return false;

  const expected = createHmac('sha256', secret).update(`${timestamp}.${payload}`, 'utf8').digest();
  return fields
    .filter(([key]) => key === 'v1')
    .some(([, value]) => {
      if (!/^[a-f\d]{64}$/i.test(value)) return false;
      const received = Buffer.from(value, 'hex');
      return received.length === expected.length && timingSafeEqual(received, expected);
    });
}

