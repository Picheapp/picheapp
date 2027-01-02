'use client';

import { useEffect, useState } from 'react';
import { ISLAND_WEATHER_ID, weatherTowns } from '@/lib/weather-towns';
import type { WeatherReading, WeatherSummary } from '@/lib/weather-observations';
import useHomeTown from './useHomeTown';

/** Temperatura real del pueblo escogido (o el rango de la isla). null = no hay dato reciente y no se enseña nada. */
export default function useTownWeather() {
  const town = useHomeTown();
  const [value, setValue] = useState<{ temperature: string; place: string } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const id = town || ISLAND_WEATHER_ID;
    fetch('/api/weather?town=' + encodeURIComponent(id), { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { reading?: WeatherReading | null; summary?: WeatherSummary | null } | null) => {
        if (controller.signal.aborted) return;
        const t = d?.reading ? String(d.reading.temperature) : d?.summary ? (d.summary.low === d.summary.high ? String(d.summary.low) : `${d.summary.low}–${d.summary.high}`) : null;
        setValue(t ? { temperature: t, place: weatherTowns.find((x) => x.id === town)?.name || 'Puerto Rico' } : null);
      })
      .catch(() => { if (!controller.signal.aborted) setValue(null); });
    return () => controller.abort();
  }, [town]);
  return value;
}
