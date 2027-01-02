import { getMapListingPage } from '@/lib/db';
import { categories } from '@/lib/data';
import { townCoords, validPoint } from '@/lib/towns';
import { weekOf } from '@/lib/hours';
import { mapListingPhoto } from './map-catalog';
import type { Pin } from './MapView';

export async function getMapCatalogPage(after = ''): Promise<{ pins: Pin[]; next: string|null }> {
  const pins: Pin[] = [];
  let next: string|null = after;
  // Each request walks two bounded pages (max 2,000 listings), instead of one giant payload.
  for (let i = 0; i < 2 && next !== null; i++) {
    const page = await getMapListingPage(next);
    for (const l of page.rows) {
      const exact = validPoint(l.lat,l.lng);
      const point = exact || townCoords(l.town) || townCoords(l.address);
      if (!point) continue;
      const [lat,lng] = point;
      const cat = categories.find(c => c.slug === l.category);
      pins.push({ id: 'business:'+l.id, href: '/negocio/'+encodeURIComponent(l.id), kind: 'business', name: l.name, type: l.type, town: l.town, lat, lng, cat: l.category, color: cat?.fg || '#2b2b2b', approximate: !exact, week: weekOf(l), photo: mapListingPhoto(l.photo_url,l.gallery), icon: cat?.icon });
    }
    next = page.next;
  }
  return { pins, next };
}
