'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { TOWNS } from '@/lib/towns';
import { bonito, cercano } from './LocationChip';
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

function saludo(): string {
  const h = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Puerto_Rico' }).format(new Date())) % 24;
  if (h >= 5 && h < 12) return 'Buenos días, ¿qué buscas hoy?';
  if (h >= 12 && h < 19) return 'Buenas tardes, ¿qué se te antoja?';
  return 'Buenas noches, ¿qué se te antoja?';
}

/** Buscador del inicio: saludo según la hora, pueblo a la izquierda y búsquedas populares al tocarlo. */
export default function HomeSearch({ placeholder }: { placeholder: string }) {
  const router = useRouter();
  const [town, setTown] = useState('');
  const [hi, setHi] = useState('');
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const box = useRef<HTMLFormElement>(null);

  useEffect(() => {
    setHi(saludo());
    try {
      const g = localStorage.getItem(KEY);
      if (g && g !== 'Fuera de Puerto Rico') setTown(g);
    } catch {}
    const close = (e: Event) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);

  const pickTown = (v: string) => {
    if (v === '__aqui') {
      navigator.geolocation?.getCurrentPosition(
        (p) => {
          const t = cercano(p.coords.latitude, p.coords.longitude);
          if (t) {
            setTown(t);
            try {
              localStorage.setItem(KEY, t);
            } catch {}
          }
        },
        () => {},
        { timeout: 10000, maximumAge: 600000 },
      );
      return;
    }
    setTown(v);
    try {
      if (v) localStorage.setItem(KEY, v);
      else localStorage.removeItem(KEY);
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
      <p className="hs-hi" suppressHydrationWarning>
        {hi || '\u00a0'}
      </p>
      <form ref={box} className="search search-v3 hs-box" action="/buscar" role="search" onSubmit={submit}>
        <label className="hs-town">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" />
          </svg>
          <span>{town || 'Todo PR'}</span>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
          <select aria-label="Pueblo" value={TOWN_LIST.includes(town) ? town : ''} onChange={(e) => pickTown(e.target.value)}>
            <option value="">Todo Puerto Rico</option>
            <option value="__aqui">📍 Usar mi ubicación</option>
            {TOWN_LIST.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <input name="q" value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => setOpen(true)} placeholder={placeholder} aria-label="Buscar" autoComplete="off" enterKeyHint="search" />
        <Link href="/buscar" className="search-filter" aria-label="Filtros">
          <Icon name="sliders" size={18} />
        </Link>
        {open && !q && (
          <div className="hs-pop" role="listbox" aria-label="Búsquedas populares">
            <b>Lo más buscado</b>
            <div>
              {POPULAR.map((p) => (
                <Link key={p.href} href={p.href} className="hs-sug" onClick={() => setOpen(false)}>
                  {p.label}
                </Link>
              ))}
            </div>
          </div>
        )}
      </form>
    </>
  );
}
