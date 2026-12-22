import Link from 'next/link';
import { Suspense } from 'react';
import type { DbListing, Rating } from '@/lib/db';
import { categories } from '@/lib/data';
import { FEATURES } from '@/lib/features';
import { activeCount, applyFilters, myPoint, PAGE_SIZE, type FilterParams } from '@/lib/filters';
import { Stars } from './ListingCard';
import BrowseActionCard from './BrowseActionCard';
import OpenBadge from './OpenBadge';
import { weekOf } from '@/lib/hours';
import { validPoint } from '@/lib/towns';
import NearMeButton from './NearMeButton';
import ResultsMap, { type MapPin } from './ResultsMap';
import Icon from './Icon';
import { businessBadges } from '@/lib/business-badges';
import { rentalRate } from '@/lib/rental-rate';
import rent from './rental-results.module.css';

type Props = {
  list: DbListing[];
  ratings: Record<string, Rating>;
  sp: FilterParams;
  /** Ruta de esta página, por ejemplo /buscar o /explorar/restaurantes. */
  base: string;
  /** Parámetros propios de la página que se conservan (por ejemplo la búsqueda q). */
  keep?: Record<string, string | undefined>;
  empty?: React.ReactNode;
  rentals?: boolean;
  resultLabel?: string;
  hideCount?: boolean;
};

const SORTS: [string, string][] = [
  ['', 'Relevancia'],
  ['distancia', 'Distancia'],
  ['estrellas', 'Mejor calificados'],
  ['destacados', 'Destacados'],
  ['precio', 'Precio más bajo'],
  ['vistos', 'Más vistos'],
  ['nombre', 'A–Z'],
];

function href(base: string, keep: Record<string, string | undefined>, sp: FilterParams, patch: Partial<FilterParams>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(keep)) if (v) p.set(k, v);
  const next: Record<string, string | undefined> = { ...sp, p: undefined, ...patch };
  for (const [k, v] of Object.entries(next)) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `${base}?${s}` : base;
}

function FilterForm({ base, keep, sp, id }: { base: string; keep: Record<string, string | undefined>; sp: FilterParams; id: string }) {
  const check = (name: keyof FilterParams, label: string) => (
    <label className="fcheck" htmlFor={`${id}-${name}`}>
      <input type="checkbox" id={`${id}-${name}`} name={name} value="1" defaultChecked={Boolean(sp[name])} />
      <span>{label}</span>
    </label>
  );
  return (
    <form action={base} method="get" className="filter-form">
      {Object.entries(keep).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      {sp.lat ? <input type="hidden" name="lat" value={sp.lat} /> : null}
      {sp.lng ? <input type="hidden" name="lng" value={sp.lng} /> : null}
      <div className="fgroup">
        <span className="flabel">Mostrar</span>
        {check('ab', 'Abierto ahora')}
        {check('v', 'Verificados')}
        {check('r', 'Con reservas')}
        {check('f', 'Con fotos')}
      </div>
      <div className="fgroup">
        <label className="flabel" htmlFor={`${id}-e`}>Calificación</label>
        <select id={`${id}-e`} name="e" defaultValue={sp.e || ''}>
          <option value="">Cualquiera</option>
          <option value="3">3 estrellas o más</option>
          <option value="4">4 estrellas o más</option>
          <option value="4.5">4.5 estrellas o más</option>
        </select>
      </div>
      <div className="fgroup">
        <label className="flabel" htmlFor={`${id}-amen`}>Comodidades y formas de pago</label>
        <select id={`${id}-amen`} name="amen" defaultValue={sp.amen || ''}>
          <option value="">Cualquiera</option>
          {FEATURES.map(feature => <option key={feature.slug} value={feature.slug}>{feature.label}</option>)}
        </select>
      </div>
      <div className="fgroup">
        <span className="flabel">Precio ($)</span>
        <div className="frow">
          <input type="number" inputMode="numeric" min={0} name="pmin" placeholder="Mín." defaultValue={sp.pmin || ''} aria-label="Precio mínimo" />
          <span className="sub">a</span>
          <input type="number" inputMode="numeric" min={0} name="pmax" placeholder="Máx." defaultValue={sp.pmax || ''} aria-label="Precio máximo" />
        </div>
      </div>
      {sp.lat ? (
        <div className="fgroup">
          <label className="flabel" htmlFor={`${id}-km`}>Distancia</label>
          <select id={`${id}-km`} name="km" defaultValue={sp.km || ''}>
            <option value="">Cualquiera</option>
            {[2, 5, 10, 25, 50].map((k) => (
              <option key={k} value={k}>
                A {k} km o menos
              </option>
            ))}
          </select>
        </div>
      ) : null}
      <div className="fgroup">
        <label className="flabel" htmlFor={`${id}-o`}>Ordenar por</label>
        <select id={`${id}-o`} name="o" defaultValue={sp.o || (sp.lat ? 'distancia' : '')}>
          {SORTS.filter(([k]) => k !== 'distancia' || sp.lat).map(([k, label]) => (
            <option key={k || 'rel'} value={k}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" className="cta navy">
        Ver resultados
      </button>
      {activeCount(sp) > 0 || sp.o ? (
        <Link href={href(base, keep, {}, {})} className="flink">
          Borrar filtros
        </Link>
      ) : null}
    </form>
  );
}

export default function Results({ list, ratings, sp, base, keep = {}, empty, rentals = false, resultLabel, hideCount = false }: Props) {
  const hits = applyFilters(list, ratings, sp);
  const pages = Math.max(1, Math.ceil(hits.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number(sp.p) || 1));
  const shown = hits.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const me = myPoint(sp);
  const n = activeCount(sp);
  const pins: MapPin[] = shown
    .filter((h) => h.coords)
    .map((h) => ({
      id: h.l.id,
      name: h.l.name,
      sub: `${h.l.type} · ${h.l.town}`,
      lat: h.coords![0],
      lng: h.coords![1],
      color: categories.find((c) => c.slug === h.l.category)?.fg || '#2b2b2b',
      approximate: !validPoint(h.l.lat, h.l.lng),
      price: rentals ? rentalRate(h.l)?.marker : null,
    }));
  const chip = (key: keyof FilterParams, label: string, value = '1') => {
    const on = sp[key] === value;
    return (
      <Link key={key + value} href={href(base, keep, sp, { [key]: on ? undefined : value })} className={`pill-btn${on ? ' on' : ''}`} aria-pressed={on}>
        {on ? '✓ ' : ''}
        {label}
      </Link>
    );
  };

  return (
    <div className={`results${rentals ? ` ${rent.layout}` : ''}`}>
      <aside className="results-side" aria-label="Filtros">
        <h2 className="results-side-title">Filtros</h2>
        <Suspense fallback={null}>
          <NearMeButton className="pill-btn wide" />
        </Suspense>
        <FilterForm base={base} keep={keep} sp={sp} id="fs" />
      </aside>

      <div className="results-main">
        <div className="hscroll results-chips">
          <Suspense fallback={null}>
            <NearMeButton />
          </Suspense>
          {chip('ab', 'Abierto ahora')}
          {chip('e', '★ 4+', '4')}
          {chip('v', 'Verificados')}
          {chip('r', 'Con reservas')}
          {chip('amen', 'Estacionamiento', 'parking')}
          {chip('amen', 'Pet friendly', 'mascotas')}
          {chip('amen', 'ATH Móvil', 'ath')}
        </div>
        <details className="filters-sheet">
          <summary className="pill-btn">
            <Icon name="sliders" size={15} /> Más filtros{n ? ` (${n})` : ''}
          </summary>
          <FilterForm base={base} keep={keep} sp={sp} id="fm" />
        </details>

        {(!hideCount || resultLabel || pages > 1 || (rentals && pins.length > 0)) && <div className="results-head">
          {(!hideCount || resultLabel || pages > 1) && <span className="sub" role={resultLabel ? 'status' : undefined}>
            {resultLabel && <strong>{resultLabel}</strong>}
            {!hideCount && <>{resultLabel ? ' · ' : ''}<b>{hits.length}</b> {hits.length === 1 ? 'resultado' : 'resultados'}</>}
            {pages > 1 ? `${resultLabel || !hideCount ? ' · ' : ''}Página ${page} de ${pages}` : ''}
          </span>}
          {rentals && pins.length > 0 && <Link className={rent.mapLink} href="/mapa?categoria=alquileres"><Icon name="pin" size={16} /> Mapa de alquileres</Link>}
        </div>}

        {shown.length > 0 ? (
          <div className={rentals ? rent.cards : "list"}>
            {shown.map(({ l, rating, km }) => {
              const service = categories.find(c => c.slug === l.category)?.section === 'servicios';
              const week = weekOf(l);
              const badges = businessBadges(l, Boolean(week || l.hours?.trim()));
              const trustBadge = badges.find(b => b !== 'Horario publicado');
              const hasHours = badges.includes('Horario publicado');
              const point = validPoint(l.lat, l.lng);
              const location = [l.town, point && km != null ? km.toLocaleString('es-PR', { maximumFractionDigits: km < 10 ? 1 : 0 }) + ' km' : !point ? 'Ubicación aproximada' : null].filter(Boolean).join(' · ');
              if (rentals) {
                const rate = rentalRate(l);
                const path = '/negocio/' + encodeURIComponent(l.id);
                return <BrowseActionCard key={l.id} kind="rental" href={path} title={l.name} town={location}
                  photo={l.photo_url} badge={trustBadge} description={l.type}
                  status={<><Stars r={rating} />{hasHours && <span>Horario publicado</span>}</>} price={rate?.label || 'Consultar precio'} action="Ver alquiler" />;
              }
              return <BrowseActionCard key={l.id} kind={service ? 'service' : 'business'} href={'/negocio/' + l.id + (l.bookable ? '#reservar' : service ? '#cotizar' : '')} title={l.name} town={location} photo={l.photo_url} badge={trustBadge} description={l.type}
                status={rating?.count || hasHours ? <><Stars r={rating} />{week ? <OpenBadge week={week} /> : hasHours ? <span>Horario publicado</span> : null}</> : 'Horario no confirmado'}
                action={l.bookable ? 'Reservar' : service ? 'Cotizar' : 'Ver negocio'} />;
            })}
          </div>
        ) : n > 0 ? (
          <div className="empty">
            Ningún negocio cumple con estos filtros. <Link href={href(base, keep, {}, {})}>Borrar filtros</Link>
          </div>
        ) : (
          empty || <div className="empty">Todavía no hay negocios aquí.</div>
        )}

        {pages > 1 ? (
          <nav className="pager" aria-label="Páginas">
            {page > 1 ? (
              <Link className="pill-btn" href={href(base, keep, sp, { p: String(page - 1) })}>
                ← Anterior
              </Link>
            ) : (
              <span />
            )}
            <span className="sub">
              {page} / {pages}
            </span>
            {page < pages ? (
              <Link className="pill-btn" href={href(base, keep, sp, { p: String(page + 1) })}>
                Siguiente →
              </Link>
            ) : (
              <span />
            )}
          </nav>
        ) : null}
      </div>

      {(!rentals || pins.length > 0) && <div className="results-map">
        {rentals && <p className={rent.mapNote}>Alquileres de esta página · tarifas desde, cuando están publicadas</p>}
        <ResultsMap pins={pins} me={me} rentalFallback={rentals} />
      </div>}
    </div>
  );
}
