'use client';

import { NEARBY_MESSAGES, requestNearbyPosition } from '@/lib/nearby-location';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { TOWNS } from '@/lib/towns';
import { bonito, cercano } from './LocationChip';
import { T,useLocale } from './I18n';
import Icon from './Icon';

const KEY = 'pichea-ubicacion';
const TOWN_LIST = Object.keys(TOWNS)
  .map(bonito)
  .sort((a, b) => a.localeCompare(b, 'es'));

const POPULAR: { label: string; href: string }[] = [
  { label: '🟢 Abierto ahora', href: '/buscar?ab=1' },
  { label: '🍕 Pizza', href: '/buscar?q=pizza' },
  { label: '🏖️ Playas', href: '/explorar/playas' },
  { label: '🍽️ Mofongo', href: '/buscar?q=mofongo' },
  { label: '💈 Barberías', href: '/buscar?q=barberia' },
  { label: '🎉 Eventos', href: '/eventos' },
  { label: '🏷️ Ofertas', href: '/ofertas' },
  { label: '📅 Con reservas', href: '/buscar?r=1' },
];

/** Buscador del inicio con selector de pueblo y búsquedas populares. */
export default function HomeSearch({ placeholder }: { placeholder: string }) {
  const router = useRouter();
  const {locale}=useLocale();
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState('');
  const [town, setTown] = useState('');
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const box = useRef<HTMLFormElement>(null);

  useEffect(() => {
    try {
      const g = localStorage.getItem(KEY);
      if (g && g !== 'Fuera de Puerto Rico') setTown(g);
    } catch {}
    const close = (e: Event) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const sync = () => { try { const g = localStorage.getItem(KEY); setTown(g && g !== 'Fuera de Puerto Rico' ? g : ''); } catch {} };
    document.addEventListener('pointerdown', close);
    window.addEventListener('pichea:home-location-changed', sync);
    return () => {
      document.removeEventListener('pointerdown', close);
      window.removeEventListener('pichea:home-location-changed', sync);
    };
  }, []);

  const pickTown = async (v: string) => {
    setLocationMessage('');
    if (v === '__aqui') {
      setLocating(true);
      const result = await requestNearbyPosition(navigator.geolocation);
      setLocating(false);
      if (result.error) return setLocationMessage(NEARBY_MESSAGES[result.error]);
      const t = cercano(...result.point);
      if (t) {
        setTown(t);
        try {
          localStorage.setItem(KEY, t);
          window.dispatchEvent(new Event('pichea:home-location-changed'));
        } catch {}
      }
      return;
    }
    setTown(v);
    try {
      if (v) localStorage.setItem(KEY, v);
      else localStorage.removeItem(KEY);
      window.dispatchEvent(new Event('pichea:home-location-changed'));
    } catch {}
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = q.trim();
    const full = town && text && !text.toLowerCase().includes(town.toLowerCase()) ? `${text} en ${town}` : text || town;
    router.push(full ? `/buscar?q=${encodeURIComponent(full)}` : '/buscar');
  };

  return (
    <>
    <form ref={box} className="search search-v3 hs-box" action="/buscar" role="search" onSubmit={submit}>
      <label className="hs-town">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" />
        </svg>
        <span>{locating ? 'Buscando…' : town || 'Todo PR'}</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
        <select aria-label="Pueblo" disabled={locating} value={TOWN_LIST.includes(town) ? town : ''} onChange={(e) => pickTown(e.target.value)}>
          <option value=""><T es="Todo Puerto Rico" en="All Puerto Rico"/></option>
          <option value="__aqui">📍 <T es="Usar mi ubicación" en="Use my location"/></option>
          {TOWN_LIST.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <input name="q" value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => setOpen(true)} placeholder={locale==="en"?"What are you looking for?":placeholder} aria-label="Buscar" autoComplete="off" enterKeyHint="search" />
      <Link href="/buscar" className="search-filter" aria-label="Filtros">
        <Icon name="sliders" size={18} />
      </Link>
      <button type="submit" className="hs-go"><Icon name="search" size={19} stroke={2.4} /><span><T es="Buscar" en="Search"/></span></button>
      {open && !q && (
        <div className="hs-pop" role="listbox" aria-label="Búsquedas populares">
          <b><T es="Lo más buscado" en="Popular searches"/></b>
          <div>
            {POPULAR.map((p) => (
              <Link key={p.href} href={p.href} className="hs-sug" onClick={() => setOpen(false)}>
                {locale==="en"?({"🟢 Abierto ahora":"🟢 Open now","🏖️ Playas":"🏖️ Beaches","💈 Barberías":"💈 Barbershops","🎉 Eventos":"🎉 Events","🏷️ Ofertas":"🏷️ Offers","📅 Con reservas":"📅 Bookable"} as Record<string,string>)[p.label]||p.label:p.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </form>
    {locationMessage && <p className="sub" role="status">{locationMessage}</p>}
    </>
  );
}
