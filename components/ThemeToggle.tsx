'use client';

import { useEffect, useState } from 'react';

export default function ThemeToggle({ className = 'theme-btn' }: { className?: string }) {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.classList.contains('dark')), []);
  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('pichea:theme', next ? 'dark' : 'light');
    } catch {
      /* ignore */
    }
  }
  return (
    <button type="button" className={className} onClick={toggle} aria-label={dark ? 'Modo claro' : 'Modo oscuro'} title={dark ? 'Modo claro' : 'Modo oscuro'}>
      {dark ? '☀️' : '🌙'}
    </button>
  );
}
