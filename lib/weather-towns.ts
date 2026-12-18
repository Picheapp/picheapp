import { TOWNS } from './towns';

export const ISLAND_WEATHER_ID = 'puerto-rico';
export function weatherPreference(saved: string | null) {
  return saved && weatherTowns.some(t => t.id === saved) ? saved : ISLAND_WEATHER_ID;
}

const names = 'Adjuntas|Aguada|Aguadilla|Aguas Buenas|Aibonito|Añasco|Arecibo|Arroyo|Barceloneta|Barranquitas|Bayamón|Cabo Rojo|Caguas|Camuy|Canóvanas|Carolina|Cataño|Cayey|Ceiba|Ciales|Cidra|Coamo|Comerío|Corozal|Culebra|Dorado|Fajardo|Florida|Guánica|Guayama|Guayanilla|Guaynabo|Gurabo|Hatillo|Hormigueros|Humacao|Isabela|Jayuya|Juana Díaz|Juncos|Lajas|Lares|Las Marías|Las Piedras|Loíza|Luquillo|Manatí|Maricao|Maunabo|Mayagüez|Moca|Morovis|Naguabo|Naranjito|Orocovis|Patillas|Peñuelas|Ponce|Quebradillas|Rincón|Río Grande|Sabana Grande|Salinas|San Germán|San Juan|San Lorenzo|San Sebastián|Santa Isabel|Toa Alta|Toa Baja|Trujillo Alto|Utuado|Vega Alta|Vega Baja|Vieques|Villalba|Yabucoa|Yauco'.split('|');
const extra: Record<string, [number, number]> = {
  'aguas buenas': [18.2569,-66.1027], florida: [18.363,-66.5685], 'las marías': [18.2519,-66.9924],
  maricao: [18.1808,-66.9802], villalba: [18.1283,-66.4928],
};
export const weatherTowns = names.map(name => {
  const id = name.toLowerCase();
  return { id, name, point: (extra[id] ?? TOWNS[id]) as [number, number] };
});

export function distanceKm(a: [number, number], b: [number, number]) {
  const radians = Math.PI / 180;
  const h = Math.sin((a[0]-b[0])*radians/2)**2
    + Math.cos(a[0]*radians)*Math.cos(b[0]*radians)*Math.sin((a[1]-b[1])*radians/2)**2;
  return 12742 * Math.asin(Math.sqrt(Math.max(0, Math.min(1,h))));
}

/** Only runs locally in the browser; no exact GPS coordinates are sent or stored. */
export function nearbyWeatherTown(lat: number, lon: number) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 17.82 || lat > 18.57 || lon < -67.35 || lon > -65.18) return null;
  const here: [number, number] = [lat,lon];
  let best = { id: '', km: 22 };
  for (const town of weatherTowns) {
    const km = distanceKm(here,town.point);
    if (km < best.km) best = { id:town.id,km };
  }
  return best.id || null;
}

/** Existing Home selector may have saved a municipality or a named sector. */
export function weatherTownForHome(value: string | null) {
  if (!value) return null;
  const id = value.trim().toLowerCase().replace(/,\s*pr$/, '');
  if (weatherTowns.some(t => t.id === id)) return id;
  const point = Object.hasOwn(TOWNS,id) ? TOWNS[id] : null;
  return point ? nearbyWeatherTown(...point) : null;
}
