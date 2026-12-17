export function verifyStripeSignature(body: Uint8Array, header: string | null, secret: string, nowSeconds?: number): boolean;
export function paidCheckoutPayload(event: unknown, expectedLive: boolean): {
  p_payment_id: string; p_session_id: string; p_livemode: boolean; p_amount_total: number; p_currency: string;
} | null;
