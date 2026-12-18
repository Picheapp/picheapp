'use client';
import { T } from './I18n';

import { useEffect, useRef, useState } from 'react';
import { ISLAND_WEATHER_ID, nearbyWeatherTown, weatherPreference, weatherTowns } from '@/lib/weather-towns';
import type { WeatherReading, WeatherSummary } from '@/lib/weather-observations';
import './home-weather.css';

const key = 'pichea:weather-town';
const formatTime = new Intl.DateTimeFormat('es-PR', { hour:'numeric', minute:'2-digit', timeZone:'America/Puerto_Rico' });
const range = (low:number,high:number)=>low === high ? String(low) : low+'–'+high;
type Selection = { town: string; location: boolean };

export default function HomeWeather() {
  const [selection,setSelection] = useState<Selection>({town:ISLAND_WEATHER_ID,location:false});
  const [reading,setReading] = useState<WeatherReading|null>(null);
  const [summary,setSummary] = useState<WeatherSummary|null>(null);
  const [error,setError] = useState('');
  const [loading,setLoading] = useState(true);
  const [locating,setLocating] = useState(false);
  const [attempt,setAttempt] = useState(0);
  const locationRequest = useRef(0);

  useEffect(() => {
    try {
      const saved = weatherPreference(localStorage.getItem(key));
      if (saved !== ISLAND_WEATHER_ID) setSelection({town:saved,location:false});
    } catch { /* Default remains Puerto Rico. */ }
    return () => { locationRequest.current++; };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setReading(null); setSummary(null); setError('');
    const statewide = selection.town === ISLAND_WEATHER_ID;
    void fetch('/api/weather?town='+encodeURIComponent(selection.town), { signal:controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('unavailable');
        const data = await response.json() as { reading?: WeatherReading|null; summary?: WeatherSummary|null };
        if (controller.signal.aborted) return;
        setReading(data.reading ?? null); setSummary(data.summary ?? null);
        if (statewide && !data.summary) setError('No hay observaciones recientes disponibles para Puerto Rico.');
        if (!statewide && !data.reading) setError('No hay una observación reciente cerca de este pueblo.');
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('El tiempo no está disponible en este momento.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  },[selection,attempt]);

  function chooseTown(value: string) {
    locationRequest.current++;
    setLocating(false); setError(''); setReading(null); setSummary(null); setLoading(true);
    const town = weatherPreference(value);
    setSelection({town,location:false});
    try {
      if (town === ISLAND_WEATHER_ID) localStorage.removeItem(key);
      else localStorage.setItem(key,town);
    } catch { /* Keep the choice in this view even if storage is blocked. */ }
  }

  function locate() {
    if (!navigator.geolocation) { setError('La ubicación no está disponible. Escoge un pueblo.'); return; }
    const request = ++locationRequest.current;
    setLocating(true); setError('');
    navigator.geolocation.getCurrentPosition(position => {
      if (request !== locationRequest.current) return;
      setLocating(false);
      const town = nearbyWeatherTown(position.coords.latitude,position.coords.longitude);
      if (!town) { setError('No encontramos un pueblo de Puerto Rico cerca. Escoge uno en la lista.'); return; }
      setLoading(true); setReading(null); setSummary(null);
      setSelection({town,location:true});
    }, () => {
      if (request !== locationRequest.current) return;
      setLocating(false); setError('No pudimos usar tu ubicación. Escoge un pueblo.');
    },{enableHighAccuracy:false, timeout:9000, maximumAge:300000});
  }

  const town = weatherTowns.find(t=>t.id===selection.town);
  const statewide = selection.town === ISLAND_WEATHER_ID;
  const compactTemperature = loading ? 'Cargando…' : summary && statewide
    ? range(summary.low,summary.high)+' °F' : reading && town ? reading.temperature+' °F' : 'Sin datos';
  return (
    <section className="section home-weather-section" aria-labelledby="home-weather-title">
      <details className="home-weather">
        <summary className="home-weather-summary">
          <svg className="home-weather-icon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v2M4.9 4.9l1.4 1.4M2 12h2m13.7-5.7 1.4-1.4"/><path d="M8 12a4 4 0 0 1 7.8-1.2M8 19a3 3 0 0 1 0-6 4.5 4.5 0 1 1 8.5 1.1A2.5 2.5 0 1 1 19 19Z"/></svg>
          <span id="home-weather-title" className="home-weather-title"><T es="Tiempo" en="Weather"/> <span aria-hidden="true">·</span> {statewide?'Puerto Rico':town?.name||'Puerto Rico'}</span>
          <strong className="home-weather-compact-temperature" aria-live="polite">{compactTemperature}</strong>
          <svg className="home-weather-chevron" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
        </summary>
        <div className="home-weather-body">
        <div className="home-weather-display" aria-live="polite">
          {loading && <p>Buscando el tiempo de {statewide?'Puerto Rico':town?.name||'tu pueblo'}…</p>}
          {locating && <p>Buscando tu pueblo…</p>}
          {summary && !loading && statewide && <>
            <div className="home-weather-reading">
              <strong>{range(summary.low,summary.high)} °F</strong>
              <div><b>Puerto Rico</b><p>Rango observado · {summary.stations} {summary.stations===1?'estación':'estaciones'}</p>
                <small>Última observación: {formatTime.format(new Date(summary.latestAt))}</small>
              </div>
            </div>
            <div className="home-weather-regions" aria-label="Condiciones por región">
              {['Norte / Metro','Sur','Oeste','Este','Vieques y Culebra'].map(name=>{
                const r=summary.regions.find(x=>x.name===name);
                return <div className="home-weather-region" key={name}><span>{name}</span><b>{r?range(r.low,r.high)+' °F':'Sin datos'}</b>{r?.condition&&<small>{r.condition}</small>}</div>;
              })}
            </div>
            <p className="home-weather-note">Observaciones de estaciones disponibles, principalmente costeras; no representan la temperatura de todos los municipios ni del interior montañoso.</p>
          </>}
          {reading && !loading && town && <div className="home-weather-reading">
            <strong>{reading.temperature} °F</strong>
            <div><b>{town.name}{selection.location ? ' (cerca de ti)' : ''}</b>
              {reading.condition && <p>{reading.condition}</p>}
              <small>Estación: {reading.station} · {formatTime.format(new Date(reading.observedAt))}</small>
            </div>
          </div>}
          {error && <p>{error}{!loading && !reading && !summary && <> <button type="button" className="home-weather-retry" onClick={()=>setAttempt(n=>n+1)}><T es="Reintentar" en="Retry"/></button></>}</p>}
        </div>
        <div className="home-weather-controls">
          <label><span><T es="Ver tiempo de" en="Weather for"/></span><select value={selection.town} onChange={e=>chooseTown(e.target.value)} aria-label="Región o pueblo de Puerto Rico">
            <option value={ISLAND_WEATHER_ID}>Puerto Rico completo</option>
            {weatherTowns.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
          </select></label>
          <button type="button" onClick={locate} disabled={locating}><T es="Usar mi ubicación" en="Use my location"/></button>
        </div>
        <a className="home-weather-source" href="https://aviationweather.gov/data/api/" target="_blank" rel="noreferrer">Fuente: NOAA / NWS</a>
        </div>
      </details>
    </section>
  );
}
