'use client';

import { useEffect, useState } from 'react';
import { useLocale } from '@/components/I18n';
import { BLOCK_DAYS, BLOCK_OPTIONS, PRICE, calendarChoices, canReserve, makeSlots, matches, quote, type Campaign, type View } from './sponsored-placement';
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
  const [device, setDevice] = useState<'mobile' | 'desktop'>('mobile');
  const [headline, setHeadline] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);
  useEffect(() => {
    if (!imageFile) { setImageUrl(null); return; }
    const url = URL.createObjectURL(imageFile);
    setImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);
  const [view, setView] = useState<View>('search');
  const [query, setQuery] = useState('mofongo');
  const [category, setCategory] = useState('restaurantes');
  const slots = makeSlots(today);
  const choices = calendarChoices(draft, slots);
  const slot = choices[selected]?.state === 'trial' ? selected : -1;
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
        <span className={styles.mode}>{tr('Modo de prueba', 'Preview mode')}</span>
        <p>{tr('Prepara un anuncio para Búsqueda o Categoría y compáralo en móvil y computadora. No se reservan espacios ni se hacen cargos.', 'Plan a Search or Category ad and compare it on mobile and desktop. No ad space is reserved and no money is charged.')}</p>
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
          <fieldset className={styles.calendar} aria-describedby="placement-slot-note">
            <legend>{tr('Calendario de bloques de prueba', 'Trial block calendar')}</legend>
            <p id="placement-slot-note" className={styles.status}>{tr('Fechas y disponibilidad ilustrativas, no verificadas en inventario real.', 'Illustrative dates and availability, not checked against real inventory.')}</p>
            <div className={styles.slots}>
              {choices.map((choice, i) => {
                const selectable = choice.state === 'trial';
                const label = selectable ? tr('Bloque de prueba', 'Trial block')
                  : choice.state === 'trial-conflict' ? tr('Ocupado en el ejemplo', 'Occupied in this example')
                  : choice.state === 'out-of-range' ? tr('No caben todos los días', 'Not enough days in this window')
                  : tr('Completa la campaña', 'Complete the campaign');
                return <label className={styles.slot} key={choice.start} data-state={choice.state}>
                  <input type="radio" name="trial-slot" value={i} checked={slot === i} disabled={!selectable} onChange={() => setSelected(i)} />
                  <span><strong>{date(choice.start)} – {date(choice.end)}</strong><small>{label}</small></span>
                </label>;
              })}
            </div>
          </fieldset>
          <label className={styles.field}>{tr('Título del anuncio (opcional)', 'Ad headline (optional)')}<input value={headline} maxLength={80} onChange={e => setHeadline(e.target.value)} placeholder={tr('Ej. Prueba nuestro mofongo', 'E.g. Try our mofongo')} /></label>
          <label className={styles.field}>{tr('Imagen para la vista previa (opcional)', 'Preview image (optional)')}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => {
            const file = e.target.files?.[0];
            const invalid = !!file && (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024);
            setImageError(invalid);
            setImageFile(file && !invalid ? file : null);
            if (invalid) e.target.value = '';
          }} /></label>
          {imageError && <p className={styles.status} role="alert">{tr('Usa JPG, PNG o WebP de hasta 8 MB.', 'Use JPG, PNG or WebP, up to 8 MB.')}</p>}
          <p className={styles.status}>{tr('La imagen solo se usa en esta pestaña; no se sube ni se guarda.', 'The image stays in this tab and is not uploaded or saved.')}</p>
          <div className={styles.total}><span>{tr('Estimado de prueba', 'Trial estimate')}</span><strong>{total === null ? '—' : money(total)}</strong></div>
          <button className={styles.pay} type="submit" disabled={total === null || slot < 0}>{tr('Aplicar a la vista previa', 'Apply to preview')}</button>
          <div className={styles.status} aria-live="polite">{active ? tr('Vista previa aplicada del ', 'Preview applied for ') + ranges(active.range, active.campaign.blocks) : tr('Sin reserva ni cobro.', 'No booking or charge.')}</div>
        </form>
        <div className={styles.card}>
          <h2>{tr('Vista previa del anuncio', 'Creative preview')}</h2>
          <div className={styles.switch} role="group" aria-label={tr('Dispositivo', 'Device')}>
            <button type="button" aria-pressed={device === 'mobile'} onClick={() => setDevice('mobile')}>{tr('Móvil', 'Mobile')}</button>
            <button type="button" aria-pressed={device === 'desktop'} onClick={() => setDevice('desktop')}>{tr('Computadora', 'Desktop')}</button>
          </div>
          <div className={styles.switch} role="group" aria-label={tr('Tipo de resultado', 'Result type')}>
            <button type="button" aria-pressed={view === 'search'} onClick={() => setView('search')}>{tr('Búsqueda', 'Search')}</button>
            <button type="button" aria-pressed={view === 'category'} onClick={() => setView('category')}>{tr('Categoría', 'Category')}</button>
          </div>
          {view === 'search' ? <label className={styles.field}>{tr('Prueba una búsqueda', 'Try a search')}<input value={query} maxLength={80} onChange={e => setQuery(e.target.value)} placeholder="mofongo" /></label> :
            <label className={styles.field}>{tr('Explorar categoría', 'Browse category')}<select value={category} onChange={e => setCategory(e.target.value)}>{categories.map(c => <option key={c.id} value={c.id}>{tr(c.es,c.en)}</option>)}</select></label>}
          <div className={styles.device} data-device={device}>
            <div className={styles.chrome} aria-hidden="true"><i/><i/><i/><strong>PICHEA</strong></div>
          <div className={styles.results} aria-live="polite">
            <h3>{view === 'search' ? tr('Resultados de búsqueda', 'Search results') : categoryPreview && tr(categoryPreview.es,categoryPreview.en)}</h3>
            {visible && <article className={styles.sponsor}>
              <div className={styles.creative}>
                {imageUrl && <img src={imageUrl} alt="" />}
                <span>{tr('Patrocinado', 'Sponsored')}</span>
              </div>
              <strong>{headline.trim() || sponsoredBusiness}</strong>
              {headline.trim() && <p>{sponsoredBusiness}</p>}
              <p>{tr('Posición destacada · ejemplo', 'Featured placement · example')}</p>
            </article>}
            {!active && <p className={styles.hint}>{tr('Aplica el bloque de prueba para ver el anuncio.', 'Apply a trial block to see the ad.')}</p>}
            {active && !visible && <p className={styles.hint}>{tr('Esta vista no coincide con tu promoción.', 'This view does not match your promotion.')}</p>}
            {(view === 'category' || query.trim()) && <article className={styles.organic}><strong>{view === 'category' ? categoryPreview?.result : tr('Negocio de ejemplo', 'Example business')}</strong><span>{tr('Resultado orgánico', 'Organic result')}</span></article>}
          </div>
          </div>
        </div>
      </div>
    </section>
  );
}
