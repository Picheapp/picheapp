import { randomUUID } from 'node:crypto';

type Env = Record<string, string | undefined>;
type TestSession = {
  url?: string;
  livemode?: boolean;
  mode?: string;
  status?: string;
  payment_status?: string;
  client_reference_id?: string;
  metadata?: { purpose?: string };
};
const PURPOSE = 'pichea_ad_preview';

export function sandboxKey(env: Env, mode: string | undefined) {
  if (mode !== 'preview' && mode !== 'development') return null;
  const key = env.PICHEA_AD_STRIPE_TEST_KEY?.trim();
  return key && /^sk_test_[a-zA-Z0-9]+$/.test(key) ? key : null;
}
export function paidSandboxSession(session: TestSession, customerId: string) {
  return session.livemode === false && session.mode === 'payment'
    && session.status === 'complete' && session.payment_status === 'paid'
    && session.client_reference_id === customerId && session.metadata?.purpose === PURPOSE;
}

function mode() {
  return process.env.VERCEL_ENV || (process.env.NODE_ENV === 'development' ? 'development' : undefined);
}
function sandboxOrigin() {
  if (mode() === 'development') return 'http://localhost:3000';
  const hostname = process.env.VERCEL_URL;
  return /^[a-z0-9-]+\.vercel\.app$/i.test(hostname || '') ? `https://${hostname}` : null;
}
export function adSandboxAvailable() {
  return Boolean(sandboxKey(process.env, mode()) && sandboxOrigin());
}
export async function createAdTestCheckout(name: string, amount: number, customerId: string) {
  const key = sandboxKey(process.env, mode());
  const base = sandboxOrigin();
  const cents = Math.round(amount * 100);
  if (!key || !base || !Number.isSafeInteger(cents) || cents < 50 || cents > 100_000_000 || !customerId) return null;
  const form = new URLSearchParams({
    mode: 'payment',
    success_url: `${base}/panel/anuncios?prueba={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/panel/anuncios?tab=nueva&cancelado=1`,
    client_reference_id: customerId,
    'metadata[purpose]': PURPOSE,
    'payment_method_types[0]': 'card',
    'line_items[0][price_data][currency]': 'usd',
    'line_items[0][price_data][unit_amount]': String(cents),
    'line_items[0][price_data][product_data][name]': `PRUEBA · ${name}`.slice(0, 120),
    'line_items[0][quantity]': '1',
  });
  try {
    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST', body: form, cache: 'no-store', signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Bearer ${key}`, 'Idempotency-Key': `pichea-ad-test-${randomUUID()}` },
    });
    if (!res.ok) return null;
    const session = await res.json() as TestSession;
    if (!session.url || session.livemode !== false) return null;
    return new URL(session.url).origin === 'https://checkout.stripe.com' ? session.url : null;
  } catch {
    return null;
  }
}

export async function verifyAdTestCheckout(id: string, customerId: string) {
  const key = sandboxKey(process.env, mode());
  if (!key || !/^cs_test_[a-zA-Z0-9]{8,200}$/.test(id)) return false;
  try {
    const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${id}`, {
      cache: 'no-store', signal: AbortSignal.timeout(10_000), headers: { Authorization: `Bearer ${key}` },
    });
    return res.ok && paidSandboxSession(await res.json() as TestSession, customerId);
  } catch {
    return false;
  }
}
