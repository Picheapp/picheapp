'use client';
import { T } from './I18n';
import { useEffect, useState } from 'react';
import { ISLAND_WEATHER_ID, weatherPreference, weatherTownForHome, weatherTowns } from '@/lib/weather-towns';
import type { WeatherReading, WeatherSummary } from '@/lib/weather-observations';
import './home-weather.css';

const key = 'pichea:weather-town';
const range = (low:number,high:number)=>low === high ? String(low) : low+'–'+high;

export default function HomeWeather() {
  const [selection,setSelection] = useState(ISLAND_WEATHER_ID);
  const [reading,setReading] = useState<WeatherReading|null>(null);
  const [summary,setSummary] = useState<WeatherSummary|null>(null);
  const [loading,setLoading] = useState(true);
  const [attempt,setAttempt] = useState(0);

  useEffect(() => {
    // Without a saved choice here, follow the town already picked in the search bar or menu.
    const sync = () => {
      try { setSelection(weatherPreference(localStorage.getItem(key) ?? weatherTownForHome(localStorage.getItem('pichea-ubicacion')))); }
      catch { /* The default is Puerto Rico. */ }
    };
    sync();
    window.addEventListener('pichea:home-location-changed', sync);
    return () => window.removeEventListener('pichea:home-location-changed', sync);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setReading(null); setSummary(null);
    void fetch('/api/weather?town='+encodeURIComponent(selection), {signal:controller.signal})
      .then(async response => {
        if (!response.ok) throw new Error('unavailable');
        const data = await response.json() as { reading?:WeatherReading|null; summary?:WeatherSummary|null };
        if (!controller.signal.aborted) {
          setReading(data.reading ?? null); setSummary(data.summary ?? null);
        }
      })
      .catch(() => { /* Show an honest unavailable state, not a placeholder temperature. */ })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  },[selection,attempt]);

  function chooseTown(value:string) {
    const town = weatherPreference(value);
    if(town===selection) return;
    setLoading(true); setReading(null); setSummary(null); setSelection(town);
    try {
      localStorage.setItem(key,town);
    } catch { /* The selector works even when storage is blocked. */ }
  }

  const statewide = selection===ISLAND_WEATHER_ID;
  const town = weatherTowns.find(t=>t.id===selection);
  const temperature = statewide && summary ? range(summary.low,summary.high) : !statewide && reading ? String(reading.temperature) : null;
  return (
    <section className="section home-weather-section" aria-labelledby="home-weather-title">
      <div className="home-weather">
        <div className="home-weather-main">
          <span className="home-weather-icon" aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v2M4.9 4.9l1.4 1.4M2 12h2m13.7-5.7 1.4-1.4"/><path d="M8 12a4 4 0 0 1 7.8-1.2M8 19a3 3 0 0 1 0-6 4.5 4.5 0 1 1 8.5 1.1A2.5 2.5 0 1 1 19 19Z"/></svg>
          </span>
          <div className="home-weather-reading">
            <h2 id="home-weather-title"><T es="Tiempo" en="Weather"/> · {statewide?'Puerto Rico':town?.name||'Puerto Rico'}</h2>
            <div className="home-weather-value" aria-live="polite">
              {loading ? <span className="home-weather-state"><T es="Cargando…" en="Loading…"/></span> :
                temperature!==null ? <><strong>{temperature}</strong><span className="home-weather-unit">°F</span></> :
                  <span className="home-weather-state"><T es="Sin datos recientes" en="No recent data"/></span>}
            </div>
            {!loading && temperature!==null && (statewide ?
              <small><T es="Rango observado" en="Observed range"/></small> :
              reading?.condition && <small>{reading.condition}</small>)}
            {!loading && temperature===null && <button type="button" className="home-weather-retry" onClick={()=>setAttempt(n=>n+1)}><T es="Reintentar" en="Retry"/></button>}
          </div>
        </div>
        <div className="home-weather-controls">
          <label htmlFor="home-weather-town"><T es="Ver tiempo de" en="Weather for"/></label>
          <select id="home-weather-town" value={selection} onChange={e=>chooseTown(e.target.value)}>
            <option value={ISLAND_WEATHER_ID}>Puerto Rico</option>
            {weatherTowns.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <a className="home-weather-source" href="https://aviationweather.gov/data/api/" target="_blank" rel="noreferrer">NOAA / NWS</a>
        </div>
      </div>
    </section>
  );
}
