export type ListingOption = { id: string; name: string; town: string | null; status: string };
export const CATALOG_PAGE_SIZE = 250;
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export function filterListingOptions<T extends ListingOption>(entries: T[], query: string): T[] {
  const tokens = fold(query.trim()).split(/\s+/).filter(Boolean);
  if (!tokens.length) return entries;
  return entries.filter(({name,town}) => {
    const text = fold(`${name} ${town ?? ''}`);
    return tokens.every(token => text.includes(token));
  });
}
export function listingOptionLabel(entry: ListingOption): string {
  return [entry.name,entry.town || 'Sin municipio',entry.status === 'pending' ? 'Pendiente' : null].filter(Boolean).join(' · ');
}
export function readCatalogPage(raw: string | null): number | null {
  if (raw === null) return 0;
  if (!/^\d{1,4}$/.test(raw)) return null;
  return Number(raw);
}
