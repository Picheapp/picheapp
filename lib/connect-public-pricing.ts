// Public offer for manual requests only. This is not a Stripe price.
export const individualConnectOffer = { slug: 'individual', monthlyCents: 1299, annualCents: 9900 } as const;

export function publicConnectMonthlyCents(plan: { slug: string; monthly_cents: number | null }) {
  return plan.slug === individualConnectOffer.slug ? individualConnectOffer.monthlyCents : plan.monthly_cents;
}
