type ListingSignals = {
  name: string;
  town?: string | null;
  website?: string | null;
  photo_url?: string | null;
  gallery?: unknown;
  phone?: string | null;
  whatsapp?: string | null;
  hours?: string | null;
  week_hours?: unknown;
  google_place_id?: string | null;
  verified?: boolean;
};

function webUrl(value: string | null | undefined, assumeHttps = false) {
  const v = value?.trim() || '';
  if (!v || v.startsWith('//') || /[\s\\\x00-\x1f]/.test(v)) return null;
  try {
    const candidate = assumeHttps && !/^[a-z][a-z\d+.-]*:/i.test(v) ? `https://${v}` : v;
    const parsed = new URL(candidate);
    return ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password && parsed.hostname ? parsed.href : null;
  } catch {
    return null;
  }
}

export function listingHealth(l: ListingSignals) {
  const query = [l.name.trim().slice(0, 140), l.town?.trim().slice(0, 70), 'Puerto Rico'].filter(Boolean).join(' ');
  const maps = new URL('https://www.google.com/maps/search/');
  maps.searchParams.set('api', '1');
  maps.searchParams.set('query', query);
  if (l.google_place_id && /^[A-Za-z0-9_-]{1,180}$/.test(l.google_place_id)) maps.searchParams.set('query_place_id', l.google_place_id);
  const images = new URL('https://www.google.com/search');
  images.searchParams.set('tbm', 'isch');
  images.searchParams.set('q', query);
  return {
    businessStatus: 'Por confirmar' as const,
    hasCover: Boolean(webUrl(l.photo_url) || l.photo_url?.trim().startsWith('/') && !l.photo_url.trim().startsWith('//')),
    galleryCount: Array.isArray(l.gallery) ? l.gallery.filter(x => typeof x === 'string' && Boolean(webUrl(x) || x.trim().startsWith('/') && !x.trim().startsWith('//'))).length : 0,
    hasContact: Boolean(l.phone?.trim() || l.whatsapp?.trim()),
    hasHours: Boolean(l.hours?.trim() || Array.isArray(l.week_hours) && l.week_hours.some(x => Array.isArray(x) && x.length === 2)),
    website: webUrl(l.website, true),
    maps: maps.href,
    images: images.href,
  };
}

export function auditSearch(raw: { vista?: unknown; q?: unknown; p?: unknown }) {
  const q = (typeof raw.q === 'string' ? raw.q : '').slice(0, 120).replace(/[%,_()\\\u0000-\u001f]/g, ' ').trim().replace(/\s+/g, ' ');
  const page = typeof raw.p === 'string' && /^[0-9]{1,6}$/.test(raw.p) ? Math.max(1, Math.min(Number(raw.p), 10_000)) : 1;
  return { q, page, missingOnly: raw.vista !== 'all' };
}
