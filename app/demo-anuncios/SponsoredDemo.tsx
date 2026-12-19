'use client';

import { useState } from 'react';
import { matches, quote, type Campaign, type View } from './sponsored-placement';
import styles from './sponsored-demo.module.css';

const categories = [
  { id: 'restaurantes', label: 'Restaurantes', result: 'Cocina del Barrio' },
  { id: 'plomeria', label: 'Plomería', result: 'Plomería Isla' },
  { id: 'estetica', label: 'Belleza', result: 'Estudio Mar' },
];
const initial: Campaign = { search: true, category: true, keyword: 'mofongo', categoryId: 'restaurantes', days: 7 };
const usd = new Intl.NumberFormat('es-PR', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });

export default function SponsoredDemo() {
  const [draft, setDraft] = useState(initial);
  const [active, setActive] = useState<Campaign | null>(null);
  const [view, setView] = useState<View>('search');
  const [query, setQuery] = useState('mofongo');
  const [category, setCategory] = useState('restaurantes');
  const total = quote(draft);
  const shown = matches(active, view, view === 'search' ? query : category);
  const categoryLabel = categories.find(c => c.id === category)?.label;
  const sponsorName = active?.categoryId === 'plomeria' ? 'Servicios Costa Azul' : active?.categoryId === 'estetica' ? 'Estudio Arena' : 'El Mofongo Sabroso';
  const update = (patch: Partial<Campaign>) => setDraft(c => ({ ...c, ...patch }));

  return (
    <section className={styles.demo} aria-labelledby="sponsored-demo-title">
      <header>
        <span className={styles.eyebrow}>Anuncios · Demo interactivo</span>
        <h2 id="sponsored-demo-title">Pon tu negocio arriba de los resultados</h2>
        <p>Compra una posición patrocinada en búsquedas, en una categoría o en ambas. Aquí no se cobra ni se publica nada.</p>
      </header>
      <div className={styles.columns}>
        <form className={styles.card} onSubmit={e => {
          e.preventDefault();
          if (total === null) return;
          setActive({ ...draft });
          if (draft.search) { setView('search'); setQuery(draft.keyword); }
          else { setView('category'); }
          setCategory(draft.categoryId);
        }}>
          <h3>1. Configura la promoción</h3>
          <fieldset>
            <legend>¿Dónde quieres aparecer?</legend>
            <label className={styles.choice}><input type="checkbox" checked={draft.search} onChange={e => update({ search: e.target.checked })} /><span><strong>Arriba en búsquedas</strong><small>Cuando alguien busca tu palabra clave.</small></span></label>
            {draft.search && <label className={styles.field}>Palabra clave<input value={draft.keyword} maxLength={45} required onChange={e => update({ keyword: e.target.value })} placeholder="Ej. mofongo" /></label>}
            <label className={styles.choice}><input type="checkbox" checked={draft.category} onChange={e => update({ category: e.target.checked })} /><span><strong>Arriba en una categoría</strong><small>Antes de los resultados de esa categoría.</small></span></label>
            {draft.category && <label className={styles.field}>Categoría<select value={draft.categoryId} onChange={e => update({ categoryId: e.target.value })}>{categories.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>}
          </fieldset>
          <label className={styles.field}>Duración<select value={draft.days} onChange={e => update({ days: Number(e.target.value) })}>{[1, 3, 7, 14, 30].map(d => <option key={d} value={d}>{d} {d === 1 ? 'día' : 'días'}</option>)}</select></label>
          <div className={styles.total}><span>Total de ejemplo</span><strong>{total === null ? '—' : usd.format(total)}</strong></div>
          <button className={styles.pay} type="submit" disabled={total === null}>Simular pago</button>
          <div className={styles.status} aria-live="polite">{active ? 'Pago simulado. Tu anuncio de ejemplo ya puede aparecer en la vista de resultados.' : 'No requiere tarjeta. El precio es ilustrativo.'}</div>
        </form>
        <div className={styles.card}>
          <h3>2. Así lo ve tu cliente</h3>
          <div className={styles.switch} aria-label="Vista de resultados">
            <button type="button" aria-pressed={view === 'search'} onClick={() => setView('search')}>Búsqueda</button>
            <button type="button" aria-pressed={view === 'category'} onClick={() => setView('category')}>Categoría</button>
          </div>
          {view === 'search' ? <label className={styles.field}>Buscar<input value={query} maxLength={80} onChange={e => setQuery(e.target.value)} placeholder="Busca un negocio o servicio" /></label> :
            <label className={styles.field}>Explorar categoría<select value={category} onChange={e => setCategory(e.target.value)}>{categories.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>}
          <div className={styles.results} aria-live="polite">
            <h4>{view === 'search' ? (query.trim() ? 'Resultados de la búsqueda' : 'Escribe una búsqueda') : categoryLabel}</h4>
            {shown && <article className={styles.sponsor}><span>Patrocinado</span><strong>{sponsorName}</strong><p>{view === 'search' ? 'Destacado para esta búsqueda' : 'Destacado en esta categoría'}</p></article>}
            {!active && <p className={styles.hint}>Simula el pago para ver la tarjeta patrocinada.</p>}
            {active && !shown && <p className={styles.hint}>Aquí no aparece el anuncio: esta vista no coincide con tu promoción.</p>}
            {(view === 'category' || query.trim()) && <article className={styles.organic}><strong>{view === 'category' ? categories.find(c => c.id === category)?.result : 'Negocio de ejemplo'}</strong><span>Resultado orgánico de ejemplo</span></article>}
          </div>
        </div>
      </div>
    </section>
  );
}
