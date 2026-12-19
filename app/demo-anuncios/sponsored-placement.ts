export type View = 'search' | 'category';
export type Campaign = { search: boolean; category: boolean; keyword: string; categoryId: string; days: number };
const DAY_RATE = 5; // Example price for the interactive demo; never used for checkout.
const words = (input: string) => input.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

export function quote(c: Campaign): number | null {
  if ((!c.search && !c.category) || !Number.isInteger(c.days) || c.days < 1 || c.days > 30) return null;
  if ((c.search && !words(c.keyword).length) || (c.category && !c.categoryId)) return null;
  return DAY_RATE * c.days * (Number(c.search) + Number(c.category));
}

export function matches(c: Campaign | null, view: View, input: string) {
  if (!c) return false;
  if (view === 'category') return c.category && c.categoryId === input;
  const keyword = words(c.keyword);
  const query = words(input);
  return c.search && keyword.length > 0 && keyword.every(word => query.includes(word));
}
