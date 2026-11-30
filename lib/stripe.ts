// Stripe por REST (sin SDK). Se activa cuando existe STRIPE_SECRET_KEY en Vercel.
const KEY = () => process.env.STRIPE_SECRET_KEY || '';

export const hasStripe = () => Boolean(KEY());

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
}): Promise<string | null> {
  if (!hasStripe()) return null;
  const p = new URLSearchParams();
  p.set('mode', 'payment');
  p.set('success_url', `${siteUrl()}/pago/exito?session_id={CHECKOUT_SESSION_ID}`);
  p.set('cancel_url', `${siteUrl()}${opts.cancelPath}`);
  p.set('client_reference_id', opts.paymentId);
  p.set('metadata[payment_id]', opts.paymentId);
  if (opts.email) p.set('customer_email', opts.email);
  p.set('line_items[0][quantity]', String(opts.qty || 1));
  p.set('line_items[0][price_data][currency]', 'usd');
  p.set('line_items[0][price_data][unit_amount]', String(Math.round(opts.amount * 100)));
  p.set('line_items[0][price_data][product_data][name]', opts.name.slice(0, 120));

  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY()}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: p.toString(),
    cache: 'no-store',
  });
  if (!res.ok) {
    console.error('stripe checkout', res.status, await res.text());
    return null;
  }
  const j = (await res.json()) as { url?: string };
  return j.url || null;
}

export async function getCheckout(id: string) {
  if (!hasStripe() || !/^cs_[A-Za-z0-9_]+$/.test(id)) return null;
  const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${id}`, {
    headers: { Authorization: `Bearer ${KEY()}` },
    cache: 'no-store',
  });
  if (!res.ok) return null;
  return (await res.json()) as { id: string; payment_status: string; client_reference_id: string | null; amount_total: number };
}
