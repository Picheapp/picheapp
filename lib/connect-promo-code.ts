// Funciones puras de los códigos de Connect. Se usan también en el navegador.

/** "gratis 2027", "Gratis-2027" y "GRATIS2027" son el mismo código. */
export function normalizePromo(raw: string | null | undefined): string {
  return String(raw ?? '').normalize('NFKC').toUpperCase().replace(/[\s_-]+/g, '').slice(0, 40);
}
export const WHATSAPP_OFFER = 'GRATIS2027';

export const validPromo = (code: string) => /^[A-Z0-9]{3,32}$/.test(code);

/** Enlace del negocio en Connect, a partir del nombre (igual que en /sistema/connect). */
export function slugFor(name: string): string {
  const s = name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-+$/, '');
  return s && s !== 'c' ? s : 'negocio';
}

