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
export type WeatherSummary = {
  low: number; high: number; stations: number; latestAt: string; oldestAt: string;
  regions: { name: string; low: number; high: number; condition: string | null; stations: number }[];
};
const regions: { name: string; ids: Station[] }[] = [
  {name:'Norte / Metro',ids:['TJSJ']},
  {name:'Sur',ids:['TJPS']},
  {name:'Oeste',ids:['TJBQ','TJMZ']},
  {name:'Este',ids:['TJNR','TJRV']},
  {name:'Vieques y Culebra',ids:['TJVQ','TJCP']},
];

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

/** Validate the provider once; ignore stale, malformed or off-island observations. */
function observations(rows: unknown, now: number) {
  const result: { id: Station; point: [number,number]; time: number; reading: WeatherReading }[] = [];
  if (!Array.isArray(rows)) return result;
  for (const input of rows.slice(0,100)) {
    if (!input || typeof input !== 'object') continue;
    const r = input as Metar;
    if (!r.icaoId || !Object.hasOwn(stations,r.icaoId) || typeof r.lat !== 'number' || typeof r.lon !== 'number' ||
        !Number.isFinite(r.lat) || !Number.isFinite(r.lon) || r.lat < 17.7 || r.lat > 18.65 || r.lon < -67.4 || r.lon > -65.1 ||
        typeof r.temp !== 'number' || !Number.isFinite(r.temp) || r.temp < -20 || r.temp > 60 ||
        typeof r.obsTime !== 'number' || !Number.isFinite(r.obsTime)) continue;
    const time = r.obsTime * 1000;
    if (time < now - 2.5 * 3600_000 || time > now + 5 * 60_000) continue;
    const id = r.icaoId as Station;
    result.push({id,point:[r.lat,r.lon],time,reading:{
      temperature: Math.round(r.temp * 1.8 + 32), condition: conditions(r.wxString,r.cover),
      station: stations[id], observedAt: new Date(time).toISOString(),
    }});
  }
  return result;
}

export function chooseWeather(rows: unknown, point: [number, number], now = Date.now()): WeatherReading | null {
  let best: { km: number; time: number; reading: WeatherReading } | undefined;
  for (const r of observations(rows,now)) {
    const km = distanceKm(point,r.point);
    if (km > 85 || (best && (km > best.km || (km === best.km && r.time <= best.time)))) continue;
    best = {km,time:r.time,reading:r.reading};
  }
  return best?.reading ?? null;
}

/** Observed range across reporting locations, not an island-wide forecast or a mountain temperature. */
export function summarizeWeather(rows: unknown, now = Date.now()): WeatherSummary | null {
  // Ceiba uses two station identifiers; count the reporting location only once.
  const recent = new Map<string,ReturnType<typeof observations>[number]>();
  for (const r of observations(rows,now)) {
    const key = r.reading.station;
    if (!recent.has(key) || recent.get(key)!.time < r.time) recent.set(key,r);
  }
  const values = [...recent.values()];
  if (!values.length) return null;
  const temperatures = values.map(r=>r.reading.temperature);
  const regional = regions.flatMap(region=>{
    const readings=values.filter(r=>region.ids.includes(r.id));
    if (!readings.length) return [];
    const temps=readings.map(r=>r.reading.temperature);
    const known=[...new Set(readings.map(r=>r.reading.condition).filter(Boolean))];
    const condition=known.length>1?'Condiciones variadas':known[0]||null;
    return [{name:region.name,low:Math.min(...temps),high:Math.max(...temps),condition,stations:readings.length}];
  });
  return {low:Math.min(...temperatures),high:Math.max(...temperatures),stations:values.length,
    latestAt:new Date(Math.max(...values.map(r=>r.time))).toISOString(),
    oldestAt:new Date(Math.min(...values.map(r=>r.time))).toISOString(),regions:regional};
}
