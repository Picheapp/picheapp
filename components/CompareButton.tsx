'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

const KEY = 'pichea:compare';
type Item = { id: string; name: string };

export function readCompare(): Item[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]') as Item[];
  } catch {
    return [];
  }
}

export default function CompareButton({ id, name }: { id: string; name: string }) {
  const [list, setList] = useState<Item[]>([]);
  useEffect(() => setList(readCompare()), []);
  const on = list.some((x) => x.id === id);
  function toggle() {
    const next = on ? list.filter((x) => x.id !== id) : [...list.filter((x) => x.id !== id), { id, name }].slice(-3);
    setList(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }
  return (
    <div className="row gap-8">
      <button type="button" className={`btn-s ${on ? 'green' : 'ghost'}`} onClick={toggle}>
        {on ? '✓ En comparación' : '⇄ Comparar'}
      </button>
      {list.length >= 2 && (
        <Link className="btn-s" href={`/comparar?ids=${list.map((x) => encodeURIComponent(x.id)).join(',')}`}>
          Comparar {list.length}
        </Link>
      )}
    </div>
  );
}
