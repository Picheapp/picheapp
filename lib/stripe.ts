import { db } from '@/lib/auth';

// Mode follows the key type; a Vercel preview can never use a live key.
const KEY = () => process.env.STRIPE_SECRET_KEY || '';

export function stripeMode(): 'test' | 'live' | null {
  const key = KEY();
  if (/^(sk|rk)_test_/.test(key) && process.env.VERCEL_ENV !== 'production') return 'test';
  if (/^(sk|rk)_live_/.test(key) && process.env.VERCEL_ENV === 'production') return 'live';
  return null;
}

export const hasStripe = () => process.env.STRIPE_CHECKOUT_ENABLED === 'true';

export function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return 'https://pichea-app.vercel.app';
}

function checkoutOrigin(mode: 'test' | 'live') {
  if (mode === 'live') return 'https://picheapp.com';
  const preview = process.env.VERCEL_URL;
  const raw = process.env.STRIPE_SANDBOX_RETURN_ORIGIN ||
    (preview ? `https://${preview}` : 'http://localhost:3000');
  const url = new URL(raw);
  const productionHosts = new Set(['picheapp.com', 'www.picheapp.com', 'pichea-app.vercel.app',
    'pichea-app-pichea-apps-projects.vercel.app', (process.env.VERCEL_PROJECT_PRODUCTION_URL || '').toLowerCase()]);
  const host = url.hostname.replace(/\.$/, '');
  if (productionHosts.has(host) || url.username || url.password || url.pathname !== '/' ||
      url.search || url.hash || (url.protocol !== 'https:' &&
      !(url.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(host) && !process.env.VERCEL_ENV))) {
    throw new Error('No se pudo iniciar el pago.');
  }
  return url.origin;
}

/** Crea una sesión de Stripe Checkout y devuelve su URL. */
export async function createCheckout(opts: {
  name: string;
  amount: number; // dólares
  qty?: number;
  paymentId: string;
  email?: string | null;
  cancelPath: string;
}): Promise<string | null> {
  if (!hasStripe()) return null;
  const mode = stripeMode();
  if (!mode || !process.env.STRIPE_WEBHOOK_SECRET) throw new Error('No se pudo iniciar el pago.');
  const origin = checkoutOrigin(mode);
  const cancel = new URL(opts.cancelPath, origin);
  const cents = Math.round(opts.amount * 100);
  const qty = opts.qty ?? 1;
  if (cancel.origin !== origin || !Number.isSafeInteger(cents) || cents <= 0 ||
      !Number.isSafeInteger(qty) || qty < 1) throw new Error('No se pudo iniciar el pago.');
  const p = new URLSearchParams();
  p.set('mode', 'payment');
  p.set('success_url', `${origin}/pago/exito?session_id={CHECKOUT_SESSION_ID}`);
  p.set('cancel_url', cancel.toString());
  p.set('client_reference_id', opts.paymentId);
  p.set('metadata[payment_id]', opts.paymentId);
  if (opts.email) p.set('customer_email', opts.email);
  p.set('line_items[0][quantity]', String(qty));
  p.set('line_items[0][price_data][currency]', 'usd');
  p.set('line_items[0][price_data][unit_amount]', String(cents));
  p.set('line_items[0][price_data][product_data][name]', opts.name.slice(0, 120));

  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY()}`, 'Content-Type': 'application/x-www-form-urlencoded', 'Idempotency-Key': `pichea-checkout-${opts.paymentId}` },
    body: p.toString(),
    cache: 'no-store',
  }).catch(() => null);
  if (!res || !res.ok) {
    console.error('Stripe Checkout session request failed', res?.status ?? 'unavailable');
    throw new Error('No se pudo iniciar el pago.');
  }
  const j = (await res.json()) as { id?: string; url?: string; livemode?: boolean };
  const expectedId = mode === 'live' ? /^cs_live_[A-Za-z0-9]+$/ : /^cs_test_[A-Za-z0-9]+$/;
  if (!j.id || !expectedId.test(j.id) || !j.url || !j.url.startsWith('https://checkout.stripe.com/') ||
      j.livemode !== (mode === 'live')) throw new Error('No se pudo iniciar el pago.');
  const c = db();
  if (!c) throw new Error('No se pudo iniciar el pago.');
  const { data, error } = await c.from('payments')
    .update({ stripe_checkout_id: j.id, stripe_livemode: j.livemode })
    .eq('id', opts.paymentId).eq('provider', 'stripe').eq('status', 'pending')
    .is('stripe_checkout_id', null).select('id').maybeSingle();
  if (error || !data) throw new Error('No se pudo iniciar el pago.');
  return j.url;
}
