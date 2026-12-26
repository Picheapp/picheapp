// Public offer for manual requests only. This is not a Stripe price.
export const individualConnectOffer = { slug: 'individual', monthlyCents: 1299, annualCents: 9900 } as const;

// Precios públicos de Digital Card. La tarjeta extra baja mientras más grande es el plan.
// null = te cotizamos. Un plan que no esté aquí usa el precio de la base de datos.
export const publicConnectPlans: Record<string, { monthlyCents: number | null; extraCents?: number }> = {
  individual: { monthlyCents: individualConnectOffer.monthlyCents },
  business: { monthlyCents: 4499, extraCents: 799 },
  professional: { monthlyCents: 9999, extraCents: 625 },
  corporate: { monthlyCents: null },
  enterprise: { monthlyCents: null },
};

export function publicConnectMonthlyCents(plan: { slug: string; monthly_cents: number | null }) {
  const p = publicConnectPlans[plan.slug];
  return p ? p.monthlyCents : plan.monthly_cents;
}

export function publicConnectExtraCents(slug: string) {
  return publicConnectPlans[slug]?.extraCents ?? null;
}
