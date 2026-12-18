import { distanceKm } from './weather-towns';

export const stations = {
  TJSJ: 'San Juan / Carolina', TJPS: 'Ponce', TJBQ: 'Aguadilla', TJMZ: 'Mayagüez',
  TJNR: 'Ceiba', TJRV: 'Ceiba', TJVQ: 'Vieques', TJCP: 'Culebra',
} as const;
type Station = keyof typeof stations;
type Metar = {
  icaoId?: string; lat?: number; lon?: number; obsTime?: number;
  temp?: number; wxString?: string; cover?: string;
};
export type WeatherReading = { temperature: number; condition: string | null; station: string; observedAt: string };

function conditions(wx = '', cover = '') {
  const value = typeof wx === 'string' ? wx : '';
  if (/TS/.test(value)) return 'Tormenta eléctrica';
  if (/SH/.test(value)) return 'Aguaceros';
  if (/RA|DZ/.test(value)) return 'Lluvia';
  if (/FG|BR/.test(value)) return 'Neblina';
  if (value.trim()) return null;
  if (cover === 'OVC') return 'Nublado';
  if (cover === 'BKN') return 'Mayormente nublado';
  if (cover === 'SCT' || cover === 'FEW') return 'Parcialmente nublado';
  if (cover === 'CLR' || cover === 'SKC' || cover === 'CAVOK') return 'Despejado';
  return null;
}

export function chooseWeather(rows: unknown, point: [number, number], now = Date.now()): WeatherReading | null {
  if (!Array.isArray(rows)) return null;
  let best: { km: number; time: number; reading: WeatherReading } | undefined;
  for (const input of rows.slice(0,100)) {
    if (!input || typeof input !== 'object') continue;
    const r = input as Metar;
    if (!r.icaoId || !Object.hasOwn(stations,r.icaoId) || typeof r.lat !== 'number' || typeof r.lon !== 'number' ||
        !Number.isFinite(r.lat) || !Number.isFinite(r.lon) || r.lat < 17.7 || r.lat > 18.65 || r.lon < -67.4 || r.lon > -65.1 ||
        typeof r.temp !== 'number' || !Number.isFinite(r.temp) || r.temp < -20 || r.temp > 60 ||
        typeof r.obsTime !== 'number' || !Number.isFinite(r.obsTime)) continue;
    const time = r.obsTime * 1000;
    if (time < now - 2.5 * 3600_000 || time > now + 5 * 60_000) continue;
    const km = distanceKm(point, [r.lat,r.lon]);
    if (km > 85 || (best && (km > best.km || (km === best.km && time <= best.time)))) continue;
    best = {km,time,reading:{
      temperature: Math.round(r.temp * 1.8 + 32), condition: conditions(r.wxString,r.cover),
      station: stations[r.icaoId as Station], observedAt: new Date(time).toISOString(),
    }};
  }
  return best?.reading ?? null;
}
