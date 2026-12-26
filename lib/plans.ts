/** Membresías de negocios: qué incluye cada plan y si sigue vigente. */
export type PlanKey = 'free' | 'pro' | 'premium';

export const PLAN_PERKS: Record<PlanKey, string[]> = {
  free: ['Perfil del negocio', 'Mensajes y reservas', 'Reseñas de clientes', 'Estadísticas básicas'],
  pro: ['Todo lo gratis', 'Insignia ⭐ Destacado', 'Primero en búsquedas y categorías', 'Sale en Recomendados del inicio', 'Pide tu entrevista en Pichea TV'],
  premium: ['Todo lo de Pro', 'Tu negocio en el banner del inicio', 'Reservas y boletos sin comisión de Pichea', 'Soporte prioritario por WhatsApp', 'Pide contenido a Pichea Agency'],
};

/** Un plan pagado cuenta solo mientras plan_until esté en el futuro. */
export function activePlan(plan?: string | null, until?: string | null, now = Date.now()): PlanKey {
  if (plan !== 'pro' && plan !== 'premium') return 'free';
  if (!until) return 'free';
  const t = new Date(until).getTime();
  return Number.isFinite(t) && t > now ? plan : 'free';
}

export const isPaidPlan = (p: PlanKey) => p !== 'free';
