import { db } from '@/lib/auth';
import { hasStripeWebhook, stripeMode } from '@/lib/stripe';
import { verifyStripeSignature, paidCheckoutPayload } from '@/lib/stripe-signature.mjs';

export const runtime = 'nodejs';
const limit = 512 * 1024;

export async function POST(request: Request) {
  const mode = stripeMode();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!mode || !secret || !hasStripeWebhook()) return new Response(null, { status: 503 });
  const signature = request.headers.get('stripe-signature');
  if (!signature) return new Response(null, { status: 400 });
  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > limit) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      chunks.push(value);
    }
  } catch {
    return new Response(null, { status: 400 });
  }
  const raw = Buffer.concat(chunks);
  if (!verifyStripeSignature(raw, signature, secret)) return new Response(null, { status: 400 });
  let event: unknown;
  try { event = JSON.parse(raw.toString('utf8')); }
  catch { return new Response(null, { status: 400 }); }
  const input = paidCheckoutPayload(event, mode === 'live');
  if (!input) return new Response(null, { status: 204 });

  const c = db();
  if (!c) return new Response(null, { status: 503 });
  const result = await Promise.resolve(c.rpc('pichea_settle_stripe_checkout', input)).catch(() => null);
  const { data, error } = result ?? { data: null, error: null };
  if (error || (data !== 'paid' && data !== 'duplicate')) {
    // Leave failed deliveries visible/retriable in Stripe; never log the payload, signature or customer data.
    console.error('Stripe checkout fulfillment not applied', error?.code ?? data ?? 'unavailable');
    return new Response(null, { status: 503 });
  }
  return new Response(null, { status: 204 });
}
