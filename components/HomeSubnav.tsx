'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { TOWNS } from '@/lib/towns';
import { bonito } from './LocationChip';
import { T, useLocale } from './I18n';
import Icon from './Icon';
import useTownWeather from './useTownWeather';

const KEY = 'pichea-ubicacion';
const TOWN_LIST = Object.keys(TOWNS).map(bonito).sort((a, b) => a.localeCompare(b, 'es'));

/** Segunda línea del menú en el inicio (computadora): pueblo, accesos y temperatura. */
export default function HomeSubnav() {
  const { locale } = useLocale();
  const weather = useTownWeather();
  const [town, setTown] = useState('');
  useEffect(() => {
    const sync = () => { try { const t = localStorage.getItem(KEY); setTown(t && t !== 'Fuera de Puerto Rico' ? t : ''); } catch {} };
    sync();
    window.addEventListener('pichea:home-location-changed', sync);
    return () => window.removeEventListener('pichea:home-location-changed', sync);
  }, []);
  function pick(value: string) {
    setTown(value);
    try {
      if (value) localStorage.setItem(KEY, value); else localStorage.removeItem(KEY);
      window.dispatchEvent(new Event('pichea:home-location-changed'));
    } catch {}
  }
  return (
    <div className="dsub">
      <div className="dsub-in">
        <label className="dsub-town">
          <Icon name="pin" size={15} />
          <span>{town || <T es="Todo Puerto Rico" en="All Puerto Rico" />}</span>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          <select aria-label={locale === 'en' ? 'Your town' : 'Tu pueblo'} value={TOWN_LIST.includes(town) ? town : ''} onChange={(e) => pick(e.target.value)}>
            <option value="">{locale === 'en' ? 'All Puerto Rico' : 'Todo Puerto Rico'}</option>
            {TOWN_LIST.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <nav aria-label={locale === 'en' ? 'More from Pichea' : 'Más de Pichea'}>
          <Link href="/negocios"><T es="Para negocios" en="For businesses" /></Link>
          <Link href="/ofertas"><T es="Ofertas" en="Offers" /></Link>
          <Link href="/tv">Pichea TV</Link>
        </nav>
        {weather && (
          <a href="#home-weather-title" className="dsub-weather" aria-label={`${weather.temperature} °F, ${weather.place}`}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="currentColor" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></svg>
            {weather.temperature}°F
          </a>
        )}
      </div>
    </div>
  );
}
