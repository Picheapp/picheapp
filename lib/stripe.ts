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
  subscription?: string | null;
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

/** Crea una sesión de Stripe Checkout y devuelve su URL. */
export async function createCheckout(opts: {
  name: string;
  amount: number; // dólares
  qty?: number;
  paymentId: string;
  email?: string | null;
  cancelPath: string;
  /** Cobro mensual automático (membresías). Los metadatos van también en la suscripción. */
  monthly?: { metadata: Record<string, string> };
}): Promise<string | null> {
  if (!hasStripe() || !Number.isFinite(opts.amount) || opts.amount <= 0 || !opts.paymentId) return null;
  const p = new URLSearchParams();
  p.set('mode', opts.monthly ? 'subscription' : 'payment');
  p.set('success_url', `${siteUrl()}/pago/exito?session_id={CHECKOUT_SESSION_ID}`);
  p.set('cancel_url', `${siteUrl()}${opts.cancelPath}`);
  p.set('client_reference_id', opts.paymentId);
  p.set('metadata[payment_id]', opts.paymentId);
  if (opts.email) p.set('customer_email', opts.email);
  p.set('line_items[0][quantity]', String(opts.qty || 1));
  p.set('line_items[0][price_data][currency]', 'usd');
  p.set('line_items[0][price_data][unit_amount]', String(Math.round(opts.amount * 100)));
  p.set('line_items[0][price_data][product_data][name]', opts.name.slice(0, 120));
  if (opts.monthly) {
    p.set('line_items[0][price_data][recurring][interval]', 'month');
    p.set('subscription_data[metadata][payment_id]', opts.paymentId);
    for (const [k, v] of Object.entries(opts.monthly.metadata)) {
      p.set(`metadata[${k}]`, v);
      p.set(`subscription_data[metadata][${k}]`, v);
    }
  }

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


/* ---------------- Suscripciones de membresía ---------------- */

export type StripeSubscription = {
  id: string;
  status: string;
  cancel_at_period_end: boolean;
  current_period_end?: number | null;
  items?: { data?: { current_period_end?: number | null }[] };
  metadata?: Record<string, string> | null;
};

async function stripeCall<T>(path: string, init?: { method?: 'GET' | 'POST'; body?: URLSearchParams }): Promise<T | null> {
  if (!hasStripe()) return null;
  try {
    const res = await fetch(`https://api.stripe.com/v1/${path}`, {
      method: init?.method || 'GET',
      headers: { Authorization: `Bearer ${KEY()}`, ...(init?.body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
      body: init?.body?.toString(),
      cache: 'no-store',
    });
    if (!res.ok) {
      console.error('[stripe]', path.split('?')[0], res.status, (await res.text()).slice(0, 300));
      return null;
    }
    return (await res.json()) as T;
  } catch (error) {
    console.error('[stripe] request failed:', error instanceof Error ? error.message : String(error));
    return null;
  }
}

/** Fin del periodo pagado (sirve con versiones de API viejas y nuevas). */
export function subscriptionPeriodEnd(sub: StripeSubscription): number | null {
  return sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end ?? null;
}

export function getSubscription(id: string) {
  if (!/^sub_[A-Za-z0-9]+$/.test(id)) return Promise.resolve(null);
  return stripeCall<StripeSubscription>(`subscriptions/${id}`);
}

/** Suscripción vigente de un negocio, buscada por sus metadatos. */
export async function findListingSubscription(listingId: string): Promise<StripeSubscription | null> {
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(listingId)) return null;
  const q = encodeURIComponent(`metadata['listing_id']:'${listingId}' AND status:'active'`);
  const r = await stripeCall<{ data: StripeSubscription[] }>(`subscriptions/search?query=${q}&limit=5`);
  return r?.data?.[0] ?? null;
}

/** Para (o reanuda) la renovación al final del mes ya pagado. */
export async function setSubscriptionRenewal(id: string, renew: boolean): Promise<boolean> {
  if (!/^sub_[A-Za-z0-9]+$/.test(id)) return false;
  const body = new URLSearchParams({ cancel_at_period_end: renew ? 'false' : 'true' });
  return Boolean(await stripeCall<StripeSubscription>(`subscriptions/${id}`, { method: 'POST', body }));
}
