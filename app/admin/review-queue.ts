const queues = [
  { key: 'reports', es: 'Reportes abiertos', en: 'Open reports', href: '/admin?tab=reportes' },
  { key: 'listings', es: 'Negocios por aprobar', en: 'Businesses to approve', href: '/admin?tab=negocios&status=pending' },
  { key: 'claims', es: 'Reclamos pendientes', en: 'Pending claims', href: '/admin?tab=reclamos' },
  { key: 'classifieds', es: 'Clasificados por aprobar', en: 'Classifieds to approve', href: '/admin?tab=clasificados' },
  { key: 'events', es: 'Eventos por aprobar', en: 'Events to approve', href: '/admin?tab=eventos' },
  { key: 'reviews', es: 'Reseñas reportadas', en: 'Reported reviews', href: '/admin?tab=resenas' },
] as const;

type Counts = Record<(typeof queues)[number]['key'], number>;

export function adminReviewQueue(counts: Counts) {
  return queues.flatMap((entry) => counts[entry.key] > 0 ? [{ ...entry, count: counts[entry.key] }] : []);
}
