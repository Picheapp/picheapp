'use client';

import { useEffect, useState } from 'react';
import { useLocale } from './I18n';

const EVENT = 'pichea:theme-changed';
export default function ThemeToggle({ className = 'theme-btn' }: { className?: string }) {
  const [dark, setDark] = useState(false);
  const { locale } = useLocale();
  useEffect(() => {
    const sync = () => setDark(document.documentElement.classList.contains('dark'));
    const storage = (e: StorageEvent) => {
      if (e.key !== 'pichea:theme') return;
      document.documentElement.classList.toggle('dark', e.newValue === 'dark');
      sync();
    };
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', storage);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener('storage', storage);
    };
  }, []);
  function toggle() {
    const next = !document.documentElement.classList.contains('dark');
    document.documentElement.classList.toggle('dark', next);
    setDark(next);
    try { localStorage.setItem('pichea:theme', next ? 'dark' : 'light'); } catch {}
    window.dispatchEvent(new Event(EVENT));
  }
  const label = locale === 'en' ? (dark ? 'Switch to light mode' : 'Switch to dark mode') : (dark ? 'Modo claro' : 'Modo oscuro');
  return (
    <button type="button" className={className + ' theme-control'} onClick={toggle} aria-pressed={dark} aria-label={label} title={label}>
      {dark ? '☀️' : '🌙'}
    </button>
  );
}
