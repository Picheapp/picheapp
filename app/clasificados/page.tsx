import Link from 'next/link';
import Icon from '@/components/Icon';
import CatIcon from '@/components/CatIcon';
import BrowseActionCard from '@/components/BrowseActionCard';
import { AutoAskingPriceBadge } from './AutoAskingPrice';
import { AUTO_PRICE_FIELDS, classifiedAutoBenchmark } from './auto-price-bench';
import type { AutoAskingPriceRow } from '@/lib/auto-price-comparison';
import { Empty, Sec } from '@/components/Dash';
import ScrollToCurrent from './ScrollToCurrent';
import styles from './clasificados.module.css';
import Off from '@/components/Off';
import { featureOn, db, money } from '@/lib/auth';
import { CLASSIFIED_CATS, ccat } from '@/lib/market';
import { TOWNS } from '@/lib/towns';
import { classifiedFactsText, isPropertyCategory, matchesClassified, normalizeClassifiedFilters, normalized, VEHICLE_BRANDS } from '@/lib/classified-filters';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Clasificados — Pichea', description: 'Compra y vende autos, casas, artículos y empleos en Puerto Rico.' };
type C = AutoAskingPriceRow & { town: string; photo_url: string | null; boosted: boolean };
const CANDIDATE_LIMIT = 500;
const DISPLAY_LIMIT = 120;
const TOWN_OPTIONS = Object.keys(TOWNS).sort((a, b) => a.localeCompare(b, 'es'));
const townLabel = (name: string) => name.replace(/(^| )\p{L}/gu, char => char.toLocaleUpperCase('es-PR'));

export default async function Clasificados({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!(await featureOn('feature_marketplace'))) return <Off name="Clasificados" />;
  const raw = await searchParams;
  const requested = normalizeClassifiedFilters(raw);
  const cat = CLASSIFIED_CATS.some(k => k.slug === requested.category) ? requested.category : '';
  const filters = { ...requested, category: cat, town: TOWN_OPTIONS.find(t => normalized(t) === normalized(requested.town)) || '' };
  const q = filters.query;
  const cars = cat === 'autos';
  const homes = isPropertyCategory(cat);
  const hasFilters = Boolean(filters.town || filters.brand || filters.year !== undefined || filters.beds !== undefined || filters.pmin !== undefined || filters.pmax !== undefined);
  const invalidPrice = filters.pmin !== undefined && filters.pmax !== undefined && filters.pmin > filters.pmax;
  const c = db();
  let items: C[] = [];
  let others: C[] = [];
  let limited = false;
  let unavailable = false;
  if (c && !invalidPrice) {
    let query = c.from('classifieds').select(`${AUTO_PRICE_FIELDS},town,boosted`).eq('status', 'approved');
    if (cat) query = query.eq('category', cat);
    if (filters.pmin !== undefined) query = query.gte('price', filters.pmin);
    if (filters.pmax !== undefined) query = query.lte('price', filters.pmax);
    const { data, error } = await query.order('boosted', { ascending: false }).order('created_at', { ascending: false }).limit(CANDIDATE_LIMIT);
    const candidates = (data as C[]) || [];
    items = candidates.filter(item => matchesClassified(item, filters));
    limited = candidates.length >= CANDIDATE_LIMIT || items.length > DISPLAY_LIMIT;
    unavailable = Boolean(error);
    // Categoría sin anuncios: enseña lo más reciente de las demás para que la página no quede vacía.
    if (cat && !q && !hasFilters && !unavailable && !items.length) {
      const { data: recent } = await c.from('classifieds').select(`${AUTO_PRICE_FIELDS},town,boosted`).eq('status', 'approved').neq('category', cat).order('created_at', { ascending: false }).limit(6);
      others = (recent as C[]) || [];
    }
  }
  const compared = cars && c && !unavailable ? await classifiedAutoBenchmark(c, items.slice(0, DISPLAY_LIMIT)) : null;
  const currentQuery = new URLSearchParams(q ? { q } : {});
  const reset = new URLSearchParams(cat ? { cat } : {});
  if (q) reset.set('q', q);
  const sellHref = cat ? '/vender/nuevo?cat=' + encodeURIComponent(cat) : '/vender/nuevo';
  const current = cat ? ccat(cat) : null;
  const dollars = (n: number) => '$' + n.toLocaleString('en-US');
  const active = ([
    ['town', filters.town && townLabel(filters.town)],
    ['brand', filters.brand],
    ['year', filters.year !== undefined && 'Desde ' + filters.year],
    ['beds', filters.beds !== undefined && filters.beds + (filters.beds === 1 ? ' cuarto o más' : ' cuartos o más')],
    ['pmin', filters.pmin !== undefined && 'Mín. ' + dollars(filters.pmin)],
    ['pmax', filters.pmax !== undefined && 'Máx. ' + dollars(filters.pmax)],
  ] as [string, string | false][]).filter((x): x is [string, string] => Boolean(x[1]));
  const without = (key: string) => {
    const params = new URLSearchParams(reset);
    for (const [k] of active) if (k !== key) params.set(k, String(filters[k as keyof typeof filters]));
    return '/clasificados' + (params.size ? '?' + params : '');
  };
  const card = (it: C) => <BrowseActionCard key={it.id} kind="classified" href={'/clasificados/' + it.id} title={it.title} town={it.town} photo={it.photo_url} price={it.price == null ? 'Consultar precio' : Number(it.price) === 0 ? 'Gratis' : money(it.price)} status={<><span>{[ccat(it.category).label, classifiedFactsText(it)].filter(Boolean).join(' · ')}</span>{compared?.(it) && <AutoAskingPriceBadge />}</>} badge={it.boosted ? 'Patrocinado' : undefined} />;
  return (
    <>
      <header className="hero">
        <div className="row between">
          <h1 style={{ fontSize: 24 }}>Clasificados</h1>
          <Link href={sellHref} className="icon-btn" aria-label="Vender algo">
            <Icon name="plus" size={20} stroke={2.4} />
          </Link>
        </div>
        <form className="search" action="/clasificados" role="search">
          <Icon name="search" size={20} />
          <input name="q" defaultValue={q} placeholder="Autos, casas, celulares…" aria-label="Buscar clasificados" />
          {cat && <input type="hidden" name="cat" value={cat} />}
          {Object.entries({ town: filters.town, brand: filters.brand, year: filters.year, beds: filters.beds, pmin: filters.pmin, pmax: filters.pmax }).map(([key, val]) =>
            val === '' || val === undefined ? null : <input key={key} name={key} type="hidden" value={val} />)}
          <button type="submit" aria-label="Buscar"><Icon name="search" size={18} /></button>
        </form>
      </header>
      <Sec>
        <nav id="cf-cats" className={styles.rail} aria-label="Categorías de clasificados">
          <Link href={q ? '/clasificados?' + currentQuery : '/clasificados'} aria-current={!cat ? 'page' : undefined} className={styles.tile}>
            <span className={styles.icon} style={{ background: '#ECEFF3', color: '#2D3748' }}><CatIcon name="tag" size={26} /></span>Todo
          </Link>
          {CLASSIFIED_CATS.map(k => {
            const params = new URLSearchParams(currentQuery);
            params.set('cat', k.slug);
            return (
              <Link key={k.slug} href={'/clasificados?' + params} aria-current={cat === k.slug ? 'page' : undefined} className={styles.tile}>
                <span className={styles.icon} style={{ background: k.bg, color: k.fg }}><CatIcon name={k.ic} size={26} /></span>{k.label}
              </Link>
            );
          })}
        </nav>
        <ScrollToCurrent rail="cf-cats" current={cat} />
        {(items.length > 0 || active.length > 0 || q !== '') && <details key={cat} open={invalidPrice} className={styles.filters}>
          <summary>
            <Icon name="sliders" size={19} />
            {cars ? 'Filtros de autos' : homes ? 'Filtros de propiedades' : 'Pueblo y precio'}
            {active.length > 0 && <span className={styles.count} aria-label={active.length + (active.length === 1 ? ' filtro activo' : ' filtros activos')}>{active.length}</span>}
            <span className={styles.arrow}><Icon name="chevron" size={18} /></span>
          </summary>
          <form className="form" action="/clasificados" method="get">
            {cat && <input type="hidden" name="cat" value={cat} />}
            {q && <input type="hidden" name="q" value={q} />}
            <div className="grid2">
              <div className="field"><label htmlFor="cf-town">Pueblo</label><select id="cf-town" name="town" defaultValue={filters.town}><option value="">Todos</option>{TOWN_OPTIONS.map(t => <option key={t} value={t}>{townLabel(t)}</option>)}</select></div>
              {cars && <div className="field"><label htmlFor="cf-brand">Marca</label><select id="cf-brand" name="brand" defaultValue={filters.brand}><option value="">Todas</option>{VEHICLE_BRANDS.map(b => <option key={b}>{b}</option>)}</select></div>}
              {cars && <div className="field"><label htmlFor="cf-year">Año desde</label><input id="cf-year" name="year" type="number" min="1900" max={new Date().getFullYear() + 2} defaultValue={filters.year} placeholder="Ej. 2019" /></div>}
              {homes && <div className="field"><label htmlFor="cf-beds">Cuartos (mínimo)</label><select id="cf-beds" name="beds" defaultValue={filters.beds ?? ''}><option value="">Cualquiera</option>{[1, 2, 3, 4, 5, 6].map(b => <option key={b} value={b}>{b} o más</option>)}</select></div>}
              <div className="field"><label htmlFor="cf-min">Precio mínimo</label><input id="cf-min" name="pmin" type="number" inputMode="decimal" min="0" max="100000000" step=".01" defaultValue={filters.pmin} placeholder="$ Mín." /></div>
              <div className="field"><label htmlFor="cf-max">Precio máximo</label><input id="cf-max" name="pmax" type="number" inputMode="decimal" min="0" max="100000000" step=".01" defaultValue={filters.pmax} placeholder="$ Máx." /></div>
            </div>
            {(cars || homes) && <p className="sub">Estos filtros usan lo indicado por el vendedor. Los anuncios sin ese dato no se incluyen al aplicarlo.</p>}
            <button type="submit" className="cta" style={{ height: 44 }}>Aplicar filtros</button>
          </form>
        </details>}
        {active.length > 0 && (
          <div className={styles.chips}>
            {active.map(([key, label]) => <Link key={key} href={without(key)} className={styles.chip} aria-label={'Quitar filtro ' + label}>{label}<span aria-hidden="true">×</span></Link>)}
            {active.length > 1 && <Link href={'/clasificados' + (reset.size ? '?' + reset : '')} className={styles.chip}>Borrar todos</Link>}
          </div>
        )}
      </Sec>
      <Sec last>
        {invalidPrice ? <p role="status">El precio mínimo debe ser menor o igual al máximo.</p> : unavailable ? (
          <p role="status">No se pudieron cargar los anuncios en este momento.</p>
        ) : items.length === 0 ? (
          hasFilters || q ? <Empty cta={{ href: cat ? '/clasificados?cat=' + encodeURIComponent(cat) : '/clasificados', label: 'Ver sin filtros' }}>No encontramos anuncios que coincidan con esta búsqueda.</Empty>
            : (
              <>
                <div className={styles.empty}>
                  <span className={styles.icon} style={current ? { background: current.bg, color: current.fg } : { background: '#FDE7E9', color: '#B3121F' }}><CatIcon name={current?.ic || 'tag'} size={28} /></span>
                  <h2>{current ? 'Todavía no hay anuncios en ' + current.label : 'Todavía no hay anuncios'}</h2>
                  <p>Pon el primero. Publicar es gratis y los interesados te escriben por el chat de Pichea.</p>
                  <Link href={sellHref} className="cta">Publicar gratis</Link>
                </div>
                {others.length > 0 && <><div className="section-title" style={{ marginTop: 14 }}><h2>Lo más reciente</h2><Link href="/clasificados">Ver todo</Link></div><div className="list">{others.map(card)}</div></>}
              </>
            )
        ) : (
          <>
            <p className="sub">{limited ? 'Mostrando hasta ' + Math.min(items.length, DISPLAY_LIMIT) : items.length} {items.length === 1 ? 'anuncio' : 'anuncios'}</p>
            <div className="list">
              {items.slice(0, DISPLAY_LIMIT).map(card)}
            </div>
          </>
        )}
      </Sec>
    </>
  );
}
