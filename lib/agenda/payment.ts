import 'server-only';
import { hasStripeWebhook, siteUrl } from '@/lib/stripe';
export const live = () => process.env.STRIPE_SECRET_KEY?.startsWith('sk_live_') === true;
export const accountReady = () =>
  hasStripeWebhook() &&
  siteUrl().startsWith('https://') &&
  (process.env.VERCEL_ENV === 'production'
    ? live()
    : process.env.STRIPE_SECRET_KEY?.startsWith('sk_test_') === true);
export async function stripe(path: string, params?: Record<string, string>, key?: string) {
  if (!accountReady()) throw Error('Stripe no está habilitado');
  const r = await fetch('https://api.stripe.com/v1/' + path, {
    method: params ? 'POST' : 'GET',
    cache: 'no-store',
    headers: {
      Authorization: 'Bearer ' + process.env.STRIPE_SECRET_KEY,
      ...(key ? { 'Idempotency-Key': key } : {}),
    },
    body: params ? new URLSearchParams(params) : undefined,
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw Error('Stripe no pudo completar la operación');
  return await r.json();
}
export async function verifyMerchant(account: string, recurring = false) {
  const a = await stripe('accounts/' + account);
  if (!a.charges_enabled || !a.payouts_enabled || a.capabilities?.transfers !== 'active') return false;
  if (!live()) return true;
  const hooks = await stripe('webhook_endpoints?limit=100');
  const events = [
    'checkout.session.completed',
    'checkout.session.expired',
    ...(recurring
      ? [
          'invoice.paid',
          'invoice.payment_failed',
          'customer.subscription.deleted',
          'customer.subscription.updated',
        ]
      : []),
  ];
  return hooks.data.some(
    (h: { status: string; url: string; enabled_events: string[] }) =>
      h.status === 'enabled' &&
      [
        'https://picheapp.com/api/stripe/webhook',
        'https://www.picheapp.com/api/stripe/webhook',
        siteUrl() + '/api/stripe/webhook',
      ].includes(h.url) &&
      events.every((e) => h.enabled_events.includes(e) || h.enabled_events.includes('*')),
  );
}
