type Env = Record<string, string | undefined>;
type Intent = { attemptId: string; cents: number; seats: number };
type Subscription = { id?: string; livemode?: boolean; status?: string; metadata?: Record<string, string> | null };
type StripeLine = { amount?: number; currency?: string; quantity?: number; type?: string; proration?: boolean;
  period?: { start?: number; end?: number };
  parent?: { type?: string; subscription_item_details?: { proration?: boolean; subscription?: string } };
};
type Invoice = { id?: string; livemode?: boolean; status?: string; currency?: string; amount_paid?: number; subscription?: string | null;
  parent?: { subscription_details?: { subscription?: string | null } };
  lines?: { data?: StripeLine[] };
};

export const connectBillingEnabled = (env: Env = process.env) => env.VERCEL_ENV === 'production'
  && env.PICHEA_CONNECT_BILLING_ENABLED === '1'
  && /^(?:sk|rk)_live_[\w]+$/.test(env.STRIPE_SECRET_KEY?.trim() ?? '');

export function paidConnectTerm(intent: Intent, subscription: Subscription, invoice: Invoice, now: number, live = true) {
  const subscriptionId = subscription.id;
  const invoiceId = invoice.id;
  if (!subscriptionId || !/^sub_[A-Za-z0-9]+$/.test(subscriptionId) ||
      !invoiceId || !/^in_[A-Za-z0-9]+$/.test(invoiceId) ||
      !Number.isSafeInteger(now) || now <= 0 ||
      !Number.isSafeInteger(intent.cents) || intent.cents < 100 || intent.cents > 1000000 ||
      !Number.isSafeInteger(intent.seats) || intent.seats < 1 || intent.seats > 1000 ||
      subscription.livemode !== live || invoice.livemode !== live || subscription.status !== 'active' ||
      subscription.metadata?.purpose !== 'pichea_connect_billing' ||
      subscription.metadata.connect_attempt_id !== intent.attemptId ||
      invoice.status !== 'paid' || invoice.currency !== 'usd' ||
      (invoice.parent?.subscription_details?.subscription ?? invoice.subscription) !== subscriptionId ||
      typeof invoice.amount_paid !== 'number' || invoice.amount_paid < intent.cents) return null;
  const periods = (invoice.lines?.data ?? []).filter(line => line.amount === intent.cents && line.currency === 'usd' && line.quantity === 1 &&
    (line.type === 'subscription' || line.parent?.type === 'subscription_item_details') &&
    (line.proration ?? line.parent?.subscription_item_details?.proration) === false);
  if (periods.length !== 1) return null;
  const start = periods[0].period?.start, end = periods[0].period?.end;
  if (typeof start !== 'number' || !Number.isSafeInteger(start) || start > now ||
      typeof end !== 'number' || !Number.isSafeInteger(end) || end <= now || end <= start) return null;
  return { subscriptionId, invoiceId, paidThrough: end, seats: intent.seats };
}

type CheckoutAttempt = { id: string; cents: number; label: string; expiresAt: number };
const checkoutOrigin = 'https://picheapp.com';
export async function openConnectCheckout(attempt: CheckoutAttempt, env: Env = process.env, request = fetch, now = Math.floor(Date.now()/1000)) {
  if (!connectBillingEnabled(env) || !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(attempt.id) ||
      !Number.isSafeInteger(attempt.cents) || attempt.cents < 100 || attempt.cents > 1000000 ||
      !Number.isSafeInteger(attempt.expiresAt) || attempt.expiresAt <= now || attempt.expiresAt - now > 86400 ||
      !attempt.label.trim() || attempt.label.length > 60) return null;
  const body = new URLSearchParams({
    mode: 'subscription',
    success_url: checkoutOrigin+'/panel/connect?checkout=received',
    cancel_url: checkoutOrigin+'/planes#connect',
    expires_at: String(attempt.expiresAt),
    client_reference_id: attempt.id,
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'usd',
    'line_items[0][price_data][unit_amount]': String(attempt.cents),
    'line_items[0][price_data][product_data][name]': 'PICHEA Connect · '+attempt.label,
    'line_items[0][price_data][recurring][interval]': 'month',
    'metadata[purpose]': 'pichea_connect_billing',
    'metadata[connect_attempt_id]': attempt.id,
    'subscription_data[metadata][purpose]': 'pichea_connect_billing',
    'subscription_data[metadata][connect_attempt_id]': attempt.id,
  });
  try {
    const response = await request('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: 'Bearer '+env.STRIPE_SECRET_KEY?.trim(), 'Idempotency-Key': 'pichea-connect-'+attempt.id },
      body, signal: AbortSignal.timeout(8000), cache: 'no-store',
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (data?.livemode !== true || typeof data.id !== 'string' || !/^cs_live_[\w]+$/.test(data.id) || typeof data.url !== 'string') return null;
    const u = new URL(data.url);
    return u.origin === 'https://checkout.stripe.com' && !u.username && !u.password && u.pathname.startsWith('/c/pay/')
      ? { id: data.id as string, url: u.href } : null;
  } catch {
    return null;
  }
}
