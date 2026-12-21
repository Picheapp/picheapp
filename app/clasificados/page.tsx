import Link from 'next/link';
import Icon from '@/components/Icon';
import BrowseActionCard from '@/components/BrowseActionCard';
import { AutoAskingPriceBadge } from './AutoAskingPrice';
import { AUTO_PRICE_FIELDS, classifiedAutoBenchmark } from './auto-price-bench';
import type { AutoAskingPriceRow } from '@/lib/auto-price-comparison';
import { Empty, Sec } from '@/components/Dash';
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
  }
  const compared = cars && c && !unavailable ? await classifiedAutoBenchmark(c, items.slice(0, DISPLAY_LIMIT)) : null;
  const currentQuery = new URLSearchParams(q ? { q } : {});
  const reset = new URLSearchParams(cat ? { cat } : {});
  if (q) reset.set('q', q);
  return (
    <>
      <header className="hero">
        <div className="row between">
          <h1 style={{ fontSize: 24 }}>Clasificados</h1>
          <Link href={cat ? '/vender/nuevo?cat=' + encodeURIComponent(cat) : '/vender/nuevo'} className="icon-btn" aria-label="Vender algo">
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
        <nav className="tabs" aria-label="Categorías de clasificados">
          <Link href={q ? '/clasificados?' + currentQuery : '/clasificados'} aria-current={!cat ? 'page' : undefined} className={'pill-btn' + (!cat ? ' on' : '')}>Todo</Link>
          {CLASSIFIED_CATS.map(k => {
            const params = new URLSearchParams(currentQuery);
            params.set('cat', k.slug);
            return <Link key={k.slug} href={'/clasificados?' + params} aria-current={cat === k.slug ? 'page' : undefined} className={'pill-btn' + (cat === k.slug ? ' on' : '')}>{k.label}</Link>;
          })}
        </nav>
        <details open={hasFilters || cars || homes} className="panel">
          <summary style={{ cursor: 'pointer', fontWeight: 750 }}>{cars ? 'Filtros de autos' : homes ? 'Filtros de propiedades' : 'Filtros de clasificados'}</summary>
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
            {hasFilters && <Link href={'/clasificados' + (reset.size ? '?' + reset : '')} className="pill-btn">Borrar filtros</Link>}
          </form>
        </details>
      </Sec>
      <Sec last>
        {invalidPrice ? <p role="status">El precio mínimo debe ser menor o igual al máximo.</p> : unavailable ? (
          <p role="status">No se pudieron cargar los anuncios en este momento.</p>
        ) : items.length === 0 ? (
          hasFilters || q ? <Empty cta={{ href: cat ? '/clasificados?cat=' + encodeURIComponent(cat) : '/clasificados', label: 'Ver sin filtros' }}>No encontramos anuncios que coincidan con esta búsqueda.</Empty>
            : <Empty cta={{ href: '/vender/nuevo', label: 'Publicar un anuncio' }}>No hay anuncios aquí todavía.</Empty>
        ) : (
          <>
            <p className="sub">{limited ? 'Mostrando hasta ' + Math.min(items.length, DISPLAY_LIMIT) : items.length} {items.length === 1 ? 'anuncio' : 'anuncios'}</p>
            <div className="list">
              {items.slice(0, DISPLAY_LIMIT).map(it => <BrowseActionCard key={it.id} kind="classified" href={'/clasificados/' + it.id} title={it.title} town={it.town} photo={it.photo_url} price={it.price == null ? 'Consultar precio' : Number(it.price) === 0 ? 'Gratis' : money(it.price)} status={<><span>{[ccat(it.category).label, classifiedFactsText(it)].filter(Boolean).join(' · ')}</span>{compared?.(it) && <AutoAskingPriceBadge />}</>} badge={it.boosted ? 'Patrocinado' : undefined} />)}
            </div>
          </>
        )}
      </Sec>
    </>
  );
}
