export const kinds = ['Menú', 'Tienda', 'Servicios'] as const;
export const modes = ['Recogido', 'Entrega', 'Mesa', 'Servicio'];
export const stages = {
  received: 'Recibida',
  accepted: 'Aceptada',
  preparing: 'En preparación',
  ready: 'Lista',
  delivered: 'Entregada',
  refunded: 'Reembolsada',
};
export type Item = {
  id: string;
  kind: (typeof kinds)[number];
  name: string;
  category: string;
  description: string;
  price: number;
  stock: number | null;
  photo: string;
  active: boolean;
  extras: { name: string; price: number }[];
};
export type Location = {
  id: string;
  listing: string;
  name: string;
  address: string;
  hours: string;
  modes: string[];
  tax: number;
  active: boolean;
  revision: string;
  catalog: Item[];
};
export type Cart = Record<string, { qty: number; extras: number[] }>;
export const money = (v: number) => '$' + (v / 100).toFixed(2);
export function cents(v: string) {
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(v)) throw Error('Cantidad inválida');
  return Math.round(Number(v) * 100);
}
export function quote(loc: Location, cart: Cart, tip: number) {
  if (!Number.isSafeInteger(tip) || tip < 0 || !loc.active) throw Error('Local o propina inválida');
  const lines = Object.entries(cart).map(([id, { qty, extras }]) => {
    const i = loc.catalog.find((x) => x.id === id && x.active);
    if (
      !i ||
      !Number.isInteger(qty) ||
      qty < 1 ||
      qty > 50 ||
      (i.stock !== null && qty > i.stock) ||
      !Array.isArray(extras) ||
      extras.length > 10 ||
      new Set(extras).size !== extras.length
    )
      throw Error('Verifica disponibilidad y cantidades');
    const selected = extras.map((k) => {
      if (!Number.isInteger(k) || !i.extras[k]) throw Error('Extra inválido');
      return i.extras[k];
    });
    return {
      id,
      name: i.name,
      kind: i.kind,
      stock: i.stock,
      qty,
      extras: selected,
      amount: qty * (i.price + selected.reduce((s, e) => s + e.price, 0)),
    };
  });
  const subtotal = lines.reduce((s, i) => s + i.amount, 0),
    tax = Math.round((subtotal * loc.tax) / 10000),
    total = subtotal + tax + tip;
  if (!lines.length || lines.length > 50 || tip > subtotal || total < 50 || total > 99999999)
    throw Error('Revisa el total y la propina');
  return { lines, subtotal, tax, tip, total };
}
export type Details = ReturnType<typeof quote> & {
  customer: string;
  phone: string;
  mode: string;
  where: string;
  note: string;
  when: string;
};
export function secureUrl(s: string) {
  try {
    const u = new URL(s);
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : '';
  } catch {
    return '';
  }
}
