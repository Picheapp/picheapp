import { db } from '@/lib/auth';

// Never accept live keys or Connect destination charges from this Cloudflare beta.
const KEY = () => process.env.STRIPE_SECRET_KEY || '';
const beta = () => process.env.PICHEA_DEPLOYMENT_MODE === 'cloudflare-beta' &&
  process.env.PICHEA_ISOLATED_PAYMENTS === 'true';

export function stripeMode(): 'test' | 'live' | null {
  if (beta() && /^(sk|rk)_test_/.test(KEY()) && process.env.STRIPE_SANDBOX_RETURN_ORIGIN) return 'test';
  return null;
}

export const hasStripe = () => beta() && process.env.STRIPE_CHECKOUT_ENABLED === 'true';
export const hasStripeWebhook = () => stripeMode() === 'test' && /^whsec_/.test(process.env.STRIPE_WEBHOOK_SECRET || '');

// Connect and booking card deposits are unavailable in the beta. The callers
// hide these options and refuse to create booking payment records without a destination.
export function merchantDestination(_owner?: string | null): string | undefined {
  return undefined;
}

export function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return 'https://pichea-app.vercel.app';
}

function checkoutOrigin(mode: 'test' | 'live') {
  if (mode === 'live') return 'https://picheapp.com';
  const raw = process.env.STRIPE_SANDBOX_RETURN_ORIGIN || '';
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
  destination?: string;
  paymentId: string;
  email?: string | null;
  cancelPath: string;
}): Promise<string | null> {
  if (!hasStripe()) return null;
  if (opts.destination) throw new Error('No se pudo iniciar el pago.');
  const mode = stripeMode();
  if (!mode || !hasStripeWebhook()) throw new Error('No se pudo iniciar el pago.');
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
