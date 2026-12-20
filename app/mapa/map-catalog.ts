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
