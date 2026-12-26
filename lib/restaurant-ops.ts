export type OrderMode = 'all' | 'delivery' | 'pickup';

export function orderMode(value?: string): OrderMode {
  return value === 'delivery' || value === 'pickup' ? value : 'all';
}

export function selectedRestaurant<T extends { id: string }>(manageable: T[], candidate?: string): T | undefined {
  return manageable.find(l => l.id === candidate) ?? manageable[0];
}

export function storeOrdersHref(listingId?: string, mode: OrderMode = 'all') {
  const p = new URLSearchParams({ tab: 'pedidos' });
  if (listingId) p.set('negocio', listingId);
  if (mode !== 'all') p.set('modo', mode);
  return `/panel/tienda?${p.toString()}`;
}
