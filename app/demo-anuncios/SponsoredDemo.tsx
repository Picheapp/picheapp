'use client';

import { useState } from 'react';
import { useLocale } from '@/components/I18n';
import { BLOCK_DAYS, BLOCK_OPTIONS, PRICE, canReserve, makeSlots, matches, quote, type Campaign, type View } from './sponsored-placement';
import styles from './sponsored-demo.module.css';

const categories = [
  { id: 'restaurantes', es: 'Restaurantes', en: 'Restaurants', result: 'Cocina del Barrio', sponsor: 'El Mofongo Sabroso' },
  { id: 'plomeria', es: 'Plomería', en: 'Plumbing', result: 'Plomería Isla', sponsor: 'Servicios Costa Azul' },
  { id: 'estetica', es: 'Belleza', en: 'Beauty', result: 'Estudio Mar', sponsor: 'Estudio Arena' },
];
const initial: Campaign = { search: true, category: true, keyword: 'mofongo', categoryId: 'restaurantes', blocks: 1 };

export default function SponsoredDemo({ today }: { today: string }) {
  const { locale } = useLocale();
  const tr = (es: string, en: string) => locale === 'en' ? en : es;
  const money = (value: number) => new Intl.NumberFormat(tr('es-PR', 'en-US'), { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
  const date = (value: string) => new Intl.DateTimeFormat(tr('es-PR', 'en-US'), { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value + 'T00:00:00Z'));
  const [draft, setDraft] = useState(initial);
  const [active, setActive] = useState<{ campaign: Campaign; range: number } | null>(null);
  const [selected, setSelected] = useState(0);
  const [view, setView] = useState<View>('search');
  const [query, setQuery] = useState('mofongo');
  const [category, setCategory] = useState('restaurantes');
  const slots = makeSlots(today);
  const available = slots.map((_, i) => canReserve(draft, slots, i));
  const slot = available[selected] ? selected : -1;
  const total = quote(draft);
  const visible = matches(active?.campaign ?? null, view, view === 'search' ? query : category);
  const categoryPreview = categories.find(c => c.id === category);
  const sponsoredBusiness = categories.find(c => c.id === active?.campaign.categoryId)?.sponsor ?? 'El Mofongo Sabroso';
  const update = (patch: Partial<Campaign>) => setDraft(c => ({ ...c, ...patch }));
  const price = (value: number) => tr(money(value) + ' / 14 días', money(value) + ' / 14 days');
  const ranges = (start: number, blocks: number) => date(slots[start].start) + ' – ' + date(slots[start + blocks - 1].end);

  return (
    <section className={styles.demo} aria-labelledby="sponsored-demo-title">
      <header>
        <h1 id="sponsored-demo-title">{tr('Constructor de anuncios', 'Ads Builder')}</h1>
        <p>{tr('Destaca tu negocio arriba de la búsqueda o de una categoría. Reserva desde dos semanas.', 'Feature your business at the top of search results or a category. Book for at least two weeks.')}</p>
      </header>
      <div className={styles.columns}>
        <form className={styles.card} onSubmit={e => {
          e.preventDefault();
          if (total === null || !canReserve(draft, slots, slot)) return;
          setActive({ campaign: { ...draft }, range: slot });
          setView(draft.search ? 'search' : 'category');
          if (draft.search) setQuery(draft.keyword);
          setCategory(draft.categoryId);
        }}>
          <h2>{tr('Configura tu anuncio', 'Set up your ad')}</h2>
          <fieldset>
            <legend>{tr('Escoge dónde aparecer', 'Choose where to appear')}</legend>
            <label className={styles.choice}><input type="checkbox" checked={draft.search} onChange={e => update({ search: e.target.checked })} /><span><strong>{tr('Arriba en búsqueda', 'Top of search')}</strong><small>{price(PRICE.search)}</small></span></label>
            {draft.search && <label className={styles.field}>{tr('Palabra clave', 'Keyword')}<input value={draft.keyword} maxLength={45} required onChange={e => update({ keyword: e.target.value })} placeholder="mofongo" /></label>}
            <label className={styles.choice}><input type="checkbox" checked={draft.category} onChange={e => update({ category: e.target.checked })} /><span><strong>{tr('Arriba en categoría', 'Top of category')}</strong><small>{price(PRICE.category)}</small></span></label>
            {draft.category && <label className={styles.field}>{tr('Categoría del anuncio', 'Ad category')}<select value={draft.categoryId} onChange={e => update({ categoryId: e.target.value })}>{categories.map(c => <option key={c.id} value={c.id}>{tr(c.es,c.en)}</option>)}</select></label>}
            <p>{tr('Ambas ubicaciones: ', 'Both placements: ')}<strong>{price(PRICE.both)}</strong></p>
          </fieldset>
          <label className={styles.field}>{tr('Duración', 'Duration')}<select value={draft.blocks} onChange={e => update({ blocks: Number(e.target.value) })}>{BLOCK_OPTIONS.map(n => <option key={n} value={n}>{n * BLOCK_DAYS} {tr('días', 'days')}</option>)}</select></label>
          <label className={styles.field}>{tr('Turnos disponibles', 'Available slots')}
            <select aria-describedby="placement-slot-note" value={slot < 0 ? '' : slot} onChange={e => setSelected(Number(e.target.value))} required>
              <option value="" disabled>{tr('Escoge una fecha de inicio', 'Choose a start date')}</option>
              {slots.map((s,i) => <option key={s.start} value={i} disabled={!available[i]}>{available[i] ? ranges(i,draft.blocks) : date(s.start) + ' · ' + tr('No disponible', 'Unavailable')}</option>)}
            </select>
          </label>
          <p id="placement-slot-note" className={styles.status}>{tr('Disponibilidad ilustrativa. No reserva espacios reales.', 'Illustrative availability. No actual ad space is reserved.')}</p>
          <div className={styles.total}><span>{tr('Total', 'Total')}</span><strong>{total === null ? '—' : money(total)}</strong></div>
          <button className={styles.pay} type="submit" disabled={total === null || slot < 0}>{tr('Simular pago', 'Simulate payment')}</button>
          <div className={styles.status} aria-live="polite">{active ? tr('Pago de prueba confirmado para ', 'Test payment confirmed for ') + ranges(active.range, active.campaign.blocks) : tr('No requiere tarjeta ni hace cargos.', 'No card required. No charges.')}</div>
        </form>
        <div className={styles.card}>
          <h2>{tr('Así se verá tu anuncio', 'How your ad will look')}</h2>
          <div className={styles.switch} aria-label={tr('Tipo de resultado', 'Result type')}>
            <button type="button" aria-pressed={view === 'search'} onClick={() => setView('search')}>{tr('Búsqueda', 'Search')}</button>
            <button type="button" aria-pressed={view === 'category'} onClick={() => setView('category')}>{tr('Categoría', 'Category')}</button>
          </div>
          {view === 'search' ? <label className={styles.field}>{tr('Prueba una búsqueda', 'Try a search')}<input value={query} maxLength={80} onChange={e => setQuery(e.target.value)} placeholder="mofongo" /></label> :
            <label className={styles.field}>{tr('Explorar categoría', 'Browse category')}<select value={category} onChange={e => setCategory(e.target.value)}>{categories.map(c => <option key={c.id} value={c.id}>{tr(c.es,c.en)}</option>)}</select></label>}
          <div className={styles.results} aria-live="polite">
            <h3>{view === 'search' ? tr('Resultados de búsqueda', 'Search results') : categoryPreview && tr(categoryPreview.es,categoryPreview.en)}</h3>
            {visible && <article className={styles.sponsor}><span>{tr('Patrocinado', 'Sponsored')}</span><strong>{sponsoredBusiness}</strong><p>{tr('Posición destacada', 'Featured placement')}</p></article>}
            {!active && <p className={styles.hint}>{tr('Simula el pago para ver el anuncio.', 'Simulate payment to see the ad.')}</p>}
            {active && !visible && <p className={styles.hint}>{tr('Esta vista no coincide con tu promoción.', 'This view does not match your promotion.')}</p>}
            {(view === 'category' || query.trim()) && <article className={styles.organic}><strong>{view === 'category' ? categoryPreview?.result : tr('Negocio de ejemplo', 'Example business')}</strong><span>{tr('Resultado orgánico', 'Organic result')}</span></article>}
          </div>
        </div>
      </div>
    </section>
  );
}
