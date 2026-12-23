export const SEARCH_KINDS = {
  all: 'Todo', business: 'Negocios', service: 'Servicios', event: 'Eventos', offer: 'Ofertas', market: 'Market',
} as const;

export type SearchKind = keyof typeof SEARCH_KINDS;
export type CatalogHit = {
  title: string;
  kind: Exclude<SearchKind, 'all'>;
  subtitle: string | null;
  href: string;
  photo?: string | null;
  price?: number | null;
  when?: string;
  sponsored?: boolean;
  key?: string;
  coupon?: boolean;
  detail?: string;
};
export type CatalogSuggestion = Pick<CatalogHit, 'title' | 'kind' | 'subtitle' | 'href'>;

/** Plain text only; no patterns, punctuation or PostgREST expression syntax. */
export const catalogQuery = (value: unknown) => typeof value === 'string'
  ? value.slice(0, 240).normalize('NFC').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim()
  : '';

export const searchText = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function catalogMatches(q: string, ...parts: (string | null | undefined)[]) {
  const words = searchText(catalogQuery(q)).split(' ').filter(Boolean);
  const haystack = searchText(parts.filter(Boolean).join(' '));
  return words.every(word => haystack.includes(word));
}

export function selectSearchKind(value: unknown): SearchKind {
  return typeof value === 'string' && Object.hasOwn(SEARCH_KINDS, value) ? value as SearchKind : 'all';
}

export function zipCatalogSuggestions(groups: CatalogHit[][], limit: number): CatalogSuggestion[] {
  const out: CatalogSuggestion[] = [];
  const seen = new Set<string>();
  const n = Math.max(0, ...groups.map(g => g.length));
  for (let i = 0; i < n && out.length < limit; i++) {
    for (const g of groups) {
      const v = g[i];
      if (!v || seen.has(v.href) || out.length >= limit) continue;
      const { title, kind, subtitle, href } = v;
      seen.add(href);
      out.push({ title, kind, subtitle, href });
    }
  }
  return out;
}
