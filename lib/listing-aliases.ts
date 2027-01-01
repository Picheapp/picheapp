/** Fichas duplicadas: la llave es el slug viejo y el valor es la ficha que se queda. */
export const LISTING_ALIASES: Record<string, string> = {
  'rompeolasbarandgrill-aguadilla-14a7d6': 'rompeolas',
  'playa-crashboat-2': 'playa-crashboat',
  'crash-boat': 'playa-crashboat',
  'playa-flamenco-culebra': 'playa-flamenco',
};

export const LISTING_ALIAS_IDS = Object.keys(LISTING_ALIASES);

export function canonicalListingId(id: string) {
  return LISTING_ALIASES[id] || id;
}

export function listingAliasIds(keeper: string) {
  return LISTING_ALIAS_IDS.filter((id) => LISTING_ALIASES[id] === keeper);
}

export function isListingAlias(id: string) {
  return Boolean(LISTING_ALIASES[id]);
}

type Mergeable = {
  id: string;
  name?: string;
  about?: string | null;
  address?: string | null;
  town?: string | null;
  photo_url?: string | null;
  photo_credit?: string | null;
  hours?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  website?: string | null;
  gallery?: string[] | null;
  lat?: number | null;
  lng?: number | null;
  verified?: boolean;
};

const empty = (v: unknown) => v == null || v === '' || (Array.isArray(v) && v.length === 0);

/** Completa huecos de la ficha que se queda con datos de las copias, sin inventar campos. */
export function mergeListingRecords<T extends Mergeable>(keeper: T, extras: T[]): T {
  const out = { ...keeper, id: canonicalListingId(keeper.id) };
  for (const extra of extras) {
    if (!extra) continue;
    for (const key of ['about', 'address', 'town', 'photo_url', 'photo_credit', 'hours', 'phone', 'whatsapp', 'website', 'lat', 'lng'] as const) {
      if (empty(out[key]) && !empty(extra[key])) (out as Mergeable)[key] = extra[key] as never;
    }
    if ((!out.gallery || out.gallery.length === 0) && extra.gallery?.length) out.gallery = extra.gallery;
    else if (extra.gallery?.length) {
      const seen = new Set(out.gallery || []);
      out.gallery = [...(out.gallery || []), ...extra.gallery.filter((g) => !seen.has(g))];
    }
    if (!out.verified && extra.verified) out.verified = true;
    if (empty(out.about) && extra.about) out.about = extra.about;
  }
  return out;
}

export function collapseDuplicateListings<T extends Mergeable>(rows: T[]): T[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const extrasByKeeper = new Map<string, T[]>();
  for (const row of rows) {
    const keeper = canonicalListingId(row.id);
    if (keeper === row.id) continue;
    const list = extrasByKeeper.get(keeper) || [];
    list.push(row);
    extrasByKeeper.set(keeper, list);
  }
  const seen = new Set<string>();
  const out: T[] = [];
  for (const row of rows) {
    const keeperId = canonicalListingId(row.id);
    if (seen.has(keeperId)) continue;
    seen.add(keeperId);
    const keeper = byId.get(keeperId) || row;
    const extras = extrasByKeeper.get(keeperId) || [];
    out.push(mergeListingRecords({ ...keeper, id: keeperId }, extras.filter((e) => e.id !== keeperId)));
  }
  return out;
}
