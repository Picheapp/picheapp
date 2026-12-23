type Point = { lat: number; lng: number };
export type MapArea = { south: number; north: number; west: number; east: number };

export function isPinInArea(p: Point, area: MapArea) {
  return p.lat >= area.south && p.lat <= area.north && p.lng >= area.west && p.lng <= area.east;
}

/** Zoom-dependent cells for island views; identical positions stay selectable even at street zoom. */
export function clusterPins<T extends Point>(pins: T[], zoom: number): T[][] {
  const groups = new Map<string, T[]>();
  const step = 0.15 / (2 ** Math.max(0, zoom - 8));
  for (const p of pins) {
    const key = zoom >= 15 ? p.lat + ',' + p.lng
      : Math.round(p.lat / step) + ',' + Math.round(p.lng / step);
    const group = groups.get(key) || [];
    group.push(p);
    groups.set(key, group);
  }
  return [...groups.values()];
}

export function mapDistanceText(distance: number, approximate?: boolean) {
  if (approximate || distance < 0 || !Number.isFinite(distance)) return null;
  return distance < 1 ? Math.round(distance * 1000) + ' m' : distance.toFixed(1) + ' km';
}

/** Returns the first zoom at which a click can separate the group. The last
 * level uses real coordinates, so coincident locations are kept as cards. */
export function clusterExpansionZoom(pins: Point[], zoom: number) {
  if (pins.length < 2) return null;
  for (let next=Math.max(1,Math.floor(zoom)+1);next<=15;next++) {
    if (clusterPins(pins,next).length>1) return next;
  }
  return null;
}

export function mapPreviewPhoto(value: unknown) {
  if (typeof value !== 'string' || !value || /[\\\u0000-\u0020\u007f]/.test(value)) return null;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  try {
    const url=new URL(value);
    return url.protocol==='https:' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

// Use only pictures already attached to the listing, not stock images.
export function mapListingPhoto(cover: unknown, gallery: unknown) {
  const primary = mapPreviewPhoto(cover);
  if (primary || !Array.isArray(gallery)) return primary;
  for (const entry of gallery) {
    const photo = mapPreviewPhoto(entry);
    if (photo) return photo;
  }
  return null;
}
