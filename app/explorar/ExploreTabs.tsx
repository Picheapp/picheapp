'use client';

import { T,Tx,LanguageToggle,useLocale } from '@/components/I18n';
import { translate } from '@/lib/i18n';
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
  const {locale}=useLocale();
  const [tab, setTab] = useState<TabId>('todo');
  const [q, setQ] = useState('');

  const filtered = categories.filter((c) => {
    const inTab = tab === 'todo' || c.section === tab;
    const s = q.trim().toLowerCase();
    return inTab && (!s || (c.label.toLowerCase().includes(s)||translate(c.label,locale).toLowerCase().includes(s)));
  });

  const groups: { title: string; sub: string; items: Category[] }[] = [
    { title: 'Comer y salir', sub: 'Lo más buscado', items: filtered.filter((c) => c.section === 'principal') },
    { title: 'Servicios Pro', sub: 'Cotiza y reserva', items: filtered.filter((c) => c.section === 'servicios') },
    { title: 'Diario y cerca de ti', sub: 'Para el día a día', items: filtered.filter((c) => c.section === 'diario') },
  ].filter((g) => g.items.length > 0);

  return (
    <>
      <header className="topbar" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 12 }}>
        <div className="row between"><h1><Tx text="Explorar"/></h1><LanguageToggle className="locale-mobile"/></div>
        <label className="search soft">
          <Icon name="search" size={18} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={locale==="en"?"Search: plumber, barbershop, boats…":"Busca: plomero, barbería, botes…"}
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
              <Tx text={t.label}/>
            </button>
          ))}
        </div>
      </header>

      <section className="section"><div className="ops-discovery"><Link href="/radar"><b>Pichea Radar</b><span><T es="Descubre eventos y ofertas" en="Discover events and offers"/></span></Link><Link href="/trip"><b>Pichea Trip</b><span><T es="Planifica tu salida" en="Plan your outing"/></span></Link><Link href="/comunidad"><b>Comunidad Pichea</b><span><T es="Experiencias de locales" en="Experiences from locals"/></span></Link><Link href="/recompensas"><b>Pichea Rewards</b><span><T es="Beneficios por tus visitas" en="Rewards for your visits"/></span></Link></div></section>
      {groups.length === 0 ? (
        <div className="empty"><T es={`No encontramos “${q}”. Prueba con otra palabra.`} en={`No results for “${q}”. Try another word.`}/></div>
      ) : (
        groups.map((g) => (
          <section key={g.title} className="section">
            <div className="section-title">
              <h2><Tx text={g.title}/></h2>
              <span className="sub"><Tx text={g.sub}/></span>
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
