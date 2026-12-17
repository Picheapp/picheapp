'use client';

import { useEffect, useId, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon';

type Suggestion = { id: string; label: string; detail: string; href: string; kind: string };

export default function SearchBox({ initialValue = '' }: { initialValue?: string }) {
  const router = useRouter();
  const listId = useId();
  const [value, setValue] = useState(initialValue);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    const q = value.trim();
    if (q.length < 2) {
      setItems([]);
      setOpen(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch('/api/search/suggest?q=' + encodeURIComponent(q), { signal: controller.signal, cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { items?: Suggestion[] };
        setItems(data.items || []);
        setActive(-1);
        setOpen(Boolean(data.items?.length));
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'AbortError')) setItems([]);
      }
    }, 240);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (active >= 0 && items[active]) {
      router.push(items[active].href);
      setOpen(false);
      return;
    }
    const q = value.trim();
    router.push(q ? '/buscar?q=' + encodeURIComponent(q) : '/buscar');
    setOpen(false);
  }

  function keydown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' && items.length) {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % items.length);
    } else if (e.key === 'ArrowUp' && items.length) {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i <= 0 ? items.length - 1 : i - 1));
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActive(-1);
    }
  }

  return (
    <form className="search soft search-autocomplete" action="/buscar" role="search" onSubmit={submit}>
      <Icon name="search" size={18} />
      <input
        name="q"
        value={value}
        onChange={(e) => { setValue(e.target.value); setOpen(true); }}
        onFocus={() => { if (items.length) setOpen(true); }}
        onBlur={() => window.setTimeout(() => setOpen(false), 120)}
        onKeyDown={keydown}
        placeholder="Ej: dónde comer mofongo en Ponce"
        aria-label="Buscar negocios, categorías o pueblos"
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open && items.length > 0}
        aria-controls={listId}
        aria-activedescendant={active >= 0 ? listId + '-' + active : undefined}
      />
      {value && <button type="button" className="search-clear-input" aria-label="Borrar búsqueda" onClick={() => { setValue(''); setItems([]); setOpen(false); }}>×</button>}
      <button type="submit" aria-label="Buscar">
        <Icon name="search" size={18} />
      </button>
      {open && items.length > 0 && (
        <ul id={listId} className="search-suggestions" role="listbox">
          {items.map((item, i) => (
            <li key={item.id} role="presentation">
              <button
                id={listId + '-' + i}
                type="button"
                role="option"
                aria-selected={active === i}
                className={active === i ? 'on' : ''}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { router.push(item.href); setOpen(false); }}
              >
                <span className="search-suggestion-icon">{item.kind === 'Negocio' ? '⌕' : item.kind === 'Pueblo' ? '⌖' : '▦'}</span>
                <span className="search-suggestion-copy"><b>{item.label}</b><small>{item.detail}</small></span>
                <span className="search-suggestion-kind">{item.kind}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
