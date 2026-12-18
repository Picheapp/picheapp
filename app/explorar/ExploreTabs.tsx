'use client';

import { useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import CategoryChip from '@/components/CategoryChip';
import type { Category } from '@/lib/data';

const TABS = [
  { id: 'todo', label: 'Todo' },
  { id: 'servicios', label: 'Servicios Pro' },
  { id: 'diario', label: 'Diario' },
  { id: 'principal', label: 'Comer y salir' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export default function ExploreTabs({ categories }: { categories: Category[] }) {
  const [tab, setTab] = useState<TabId>('todo');
  const [q, setQ] = useState('');

  const filtered = categories.filter((c) => {
    const inTab = tab === 'todo' || c.section === tab;
    const s = q.trim().toLowerCase();
    return inTab && (!s || c.label.toLowerCase().includes(s));
  });

  const groups: { title: string; sub: string; items: Category[] }[] = [
    { title: 'Comer y salir', sub: 'Lo más buscado', items: filtered.filter((c) => c.section === 'principal') },
    { title: 'Servicios Pro', sub: 'Cotiza y reserva', items: filtered.filter((c) => c.section === 'servicios') },
    { title: 'Diario y cerca de ti', sub: 'Para el día a día', items: filtered.filter((c) => c.section === 'diario') },
  ].filter((g) => g.items.length > 0);

  return (
    <>
      <header className="topbar" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 12 }}>
        <h1>Explorar</h1>
        <label className="search soft">
          <Icon name="search" size={18} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Busca: plomero, barbería, botes…"
            aria-label="Buscar categoría"
          />
        </label>
        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              className={`pill-btn${tab === t.id ? ' on' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <section className="section"><div className="ops-discovery"><Link href="/comunidad"><b>Comunidad Pichea</b><span>Experiencias de locales</span></Link><Link href="/recompensas"><b>Pichea Rewards</b><span>Beneficios por tus visitas</span></Link></div></section>
      {groups.length === 0 ? (
        <div className="empty">No encontramos “{q}”. Prueba con otra palabra.</div>
      ) : (
        groups.map((g) => (
          <section key={g.title} className="section">
            <div className="section-title">
              <h2>{g.title}</h2>
              <span className="sub">{g.sub}</span>
            </div>
            <div className="grid4">
              {g.items.map((c) => (
                <CategoryChip key={c.slug} c={c} />
              ))}
            </div>
          </section>
        ))
      )}
      <div style={{ height: 24 }} />
    </>
  );
}
