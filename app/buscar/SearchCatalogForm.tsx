'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { catalogQuery, SEARCH_KINDS, type CatalogSuggestion } from './catalog-query';
import styles from './catalog.module.css';

export default function SearchCatalogForm({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  const [open, setOpen] = useState(false);
  const [reply, setReply] = useState<{ query: string; items: CatalogSuggestion[] } | null>(null);
  const container = useRef<HTMLDivElement>(null);
  const searchValue = catalogQuery(value);
  const items = reply?.query === searchValue ? reply.items : [];

  useEffect(() => {
    if (!open || searchValue.length < 2) return;
    const req = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch('/api/search-suggestions?' + new URLSearchParams({ q: searchValue }), { signal: req.signal });
        const data: { items: CatalogSuggestion[] } = response.ok ? await response.json() : { items: [] };
        if (!req.signal.aborted) setReply({ query: searchValue, items: data.items });
      } catch { /* Keep ordinary search usable if suggestions cannot load. */ }
    }, 320);
    return () => { window.clearTimeout(timer); req.abort(); };
  }, [open, searchValue]);

  return (
    <div className={styles.formWrap} ref={container} onKeyDown={e => { if (e.key === 'Escape') setOpen(false); }}
      onBlur={e => { if (!container.current?.contains(e.relatedTarget)) setOpen(false); }}>
      <form className="search soft" action="/buscar" role="search">
        <input type="search" name="q" value={value} maxLength={100} aria-label="Buscar en Pichea" autoComplete="off" enterKeyHint="search"
          placeholder="Ej. dónde comer mofongo en Ponce" onFocus={() => setOpen(true)} onChange={e => { setValue(e.target.value); setOpen(true); }} />
        <button className={styles.submit} type="submit">Buscar</button>
      </form>
      {open && items.length > 0 && (
        <nav className={styles.suggestions} aria-label="Sugerencias del catálogo">
          <ul>{items.map(item => (
            <li key={item.href}><Link href={item.href} onClick={() => setOpen(false)}>
              <span><strong>{item.title}</strong>{item.subtitle && <small>{item.subtitle}</small>}</span>
              <small>{SEARCH_KINDS[item.kind]}</small>
            </Link></li>
          ))}</ul>
        </nav>
      )}
    </div>
  );
}
