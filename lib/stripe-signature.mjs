import { createHmac, timingSafeEqual } from 'node:crypto';

/** Verify the signed raw body before decoding it. Stripe may include multiple v1 signatures during secret rotation. */
export function verifyStripeSignature(body, header, secret, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!header || !secret || header.length > 4096) return false;
  const fields = header.split(',').map((field) => field.trim().split('=', 2));
  const times = fields.filter(([key]) => key === 't').map(([, value]) => value);
  if (times.length !== 1 || !/^\d{1,12}$/.test(times[0] ?? '')) return false;
  if (Math.abs(nowSeconds - Number(times[0])) > 300) return false;
  const expected = createHmac('sha256', secret).update(times[0] + '.').update(body).digest();
  return fields.some(([key, value]) =>
    key === 'v1' && /^[a-fA-F0-9]{64}$/.test(value ?? '') &&
    timingSafeEqual(expected, Buffer.from(value, 'hex')));
}

export function paidCheckoutPayload(event, expectedLive) {
  if (!event || event.livemode !== expectedLive ||
      !['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) return null;
  const s = event.data?.object;
  if (!s || s.object !== 'checkout.session' || s.mode !== 'payment' || s.livemode !== expectedLive ||
      s.payment_status !== 'paid' || s.currency !== 'usd' ||
      !Number.isSafeInteger(s.amount_total) || s.amount_total <= 0 ||
      typeof s.id !== 'string' || !(expectedLive ? /^cs_live_[A-Za-z0-9]+$/ : /^cs_test_[A-Za-z0-9]+$/).test(s.id) ||
      typeof s.client_reference_id !== 'string' ||
      !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s.client_reference_id) ||
      s.metadata?.payment_id !== s.client_reference_id) return null;
  return { p_payment_id: s.client_reference_id, p_session_id: s.id, p_livemode: expectedLive,
    p_amount_total: s.amount_total, p_currency: s.currency };
}
