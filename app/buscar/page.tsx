import Link from 'next/link';
import TopBar from '@/components/TopBar';
import CategoryChip from '@/components/CategoryChip';
import Results from '@/components/Results';
import BrowseActionCard from '@/components/BrowseActionCard';
import DemandCapture from '@/components/DemandCapture';
import { categories, searchCategories } from '@/lib/data';
import { getListings, getRatings } from '@/lib/db';
import { applyFilters, FILTER_KEYS, type FilterParams } from '@/lib/filters';
import { TOWNS } from '@/lib/towns';
import { ftime, getSession, money } from '@/lib/auth';
import { saveSearch } from '@/app/actions/more';
import { aiChat, aiJson } from '@/lib/ai';
import AdBanners from '@/components/AdBanners';
import { activeAds } from '@/lib/ads';
import { otherCatalogHits, isCatalogService } from './catalog-data';
import { catalogQuery, selectSearchKind, SEARCH_KINDS, searchText, type CatalogHit, type SearchKind } from './catalog-query';
import SearchCatalogForm from './SearchCatalogForm';
import styles from './catalog.module.css';

export const metadata = { title: 'Buscar — Pichea' };

// La misma búsqueda sin resultados no vuelve a pagar Pichea AI (evita que un robot gaste créditos).
type AiSearch = { category?: string; town?: string; keywords?: string };
const aiSearchMemo = new Map<string, AiSearch | null>();

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const STOP = new Set(['en', 'de', 'la', 'el', 'los', 'las', 'un', 'una', 'para', 'cerca', 'donde', 'quiero', 'busco', 'necesito', 'por', 'con', 'y', 'a', 'mi', 'me', 'hay', 'que', 'algo', 'lugar', 'sitio', 'bueno', 'buena', 'buenos', 'mejor', 'mejores']);
const SYN: Record<string, string> = {
  comer: 'restaurantes', comida: 'restaurantes', cenar: 'restaurantes', almorzar: 'restaurantes', pizza: 'restaurantes', mofongo: 'restaurantes', cafe: 'restaurantes',
  gobierno: 'gobierno', alcaldia: 'gobierno', cesco: 'gobierno', hacienda: 'gobierno', hospital: 'hospitales', tribunal: 'gobierno', bomberos: 'gobierno', funeraria: 'funerarias', cementerio: 'funerarias',
  playa: 'playas', bote: 'botes', lancha: 'botes', yate: 'botes', barco: 'botes',
  carro: 'alquileres', auto: 'alquileres', jeep: 'alquileres',
  fiesta: 'vida-nocturna', bar: 'vida-nocturna', discoteca: 'vida-nocturna', janguear: 'vida-nocturna',
  pelo: 'barberias', recorte: 'barberias', barbero: 'barberias', unas: 'belleza', spa: 'belleza',
  museo: 'museos', ninos: 'familia', nenes: 'familia', farmacia: 'farmacias', super: 'supermercados', compras: 'compras',
};

/** Búsqueda inteligente: entiende frases como “dónde comer mofongo en Ponce”. */
function understand(q: string) {
  const n = norm(q);
  let town: string | undefined;
  for (const t of Object.keys(TOWNS).sort((a, b) => b.length - a.length)) {
    if ((' ' + n + ' ').includes(' ' + norm(t) + ' ')) {
      town = t;
      break;
    }
  }
  const rest = town ? n.replace(norm(town), ' ') : n;
  const words = rest.split(/[^a-z0-9ñ]+/).filter((w) => w.length > 1 && !STOP.has(w));
  let category: string | undefined;
  for (const w of words) {
    const c = categories.find((c) => norm(c.label) === w || norm(c.label).startsWith(w) || c.slug === w) || (SYN[w] ? categories.find((c) => c.slug === SYN[w]) : undefined);
    if (c) {
      category = c.slug;
      break;
    }
  }
  const specificFoods = new Set(['mofongo', 'pizza', 'cafe']);
  const keywords = words.filter((w) => specificFoods.has(w) || (!SYN[w] && !categories.some((c) => norm(c.label).startsWith(w) || c.slug === w))).join(' ');
  const catalogWords = words.filter(w => !['comer', 'comida', 'cenar', 'almorzar'].includes(w)).join(' ');
  return { town, category, keywords, catalogWords };
}

type SP = FilterParams & { q?: string; guardada?: string; tipo?: string; municipio?: string; categoria?: string };
const kinds = Object.keys(SEARCH_KINDS) as SearchKind[];
const titles = Object.keys(TOWNS);
const href = (params: Record<string, string | undefined>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) p.set(k, v);
  return p.size ? '/buscar?' + p : '/buscar';
};

function CatalogGroup({ title, items, countLimit, empty }: { title: string; items: CatalogHit[]; countLimit: number; empty?: boolean }) {
  if (!items.length && !empty) return null;
  return (
    <section className="section" data-demand-results>
      <div className="section-title"><h2>{title}</h2></div>
      {!items.length ? <p className="sub" role="status">No hay coincidencias en esta sección.</p> : (
        <div className={styles.sectionCards}>
          {items.slice(0, countLimit).map(item => (
            <BrowseActionCard key={item.key || item.href} href={item.href} kind={item.kind === 'market' ? 'classified' : item.kind}
              title={item.title} town={item.subtitle} photo={item.photo} badge={item.sponsored ? 'Patrocinado' : undefined}
              status={item.when ? ftime(item.when) : item.detail}
              price={item.coupon ? 'Cupón gratis' : item.price == null ? null : item.price === 0 ? 'Gratis' : money(item.price)}
              action={item.coupon ? 'Ver y guardar cupón' : item.kind === 'offer' ? 'Ver y comprar' : undefined} />
          ))}
        </div>
      )}
    </section>
  );
}


export default async function Buscar({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = catalogQuery(sp.q);
  const active = selectSearchKind(sp.tipo);
  const smart = q ? understand(q) : null;
  const chosenTown = sp.municipio === 'todos' || !titles.includes(sp.municipio || '') ? '' : sp.municipio!;
  const chosenCategory = sp.categoria === 'todas' ? '' : categories.some(c => c.slug === sp.categoria) ? sp.categoria! : '';
  const town = sp.municipio === 'todos' ? undefined : chosenTown || smart?.town;
  const category = sp.categoria === 'todas' ? undefined : chosenCategory || smart?.category;
  const filters: FilterParams = Object.fromEntries(FILTER_KEYS.map(k => [k, typeof sp[k] === 'string' ? sp[k] : undefined]));
  const searchable = Boolean(q || chosenTown || chosenCategory || Object.values(filters).some(Boolean));
  const literal = (input: string | undefined) => catalogQuery(input) || undefined;
  const effective = literal(smart?.keywords || (!smart?.town && !smart?.category ? q : ''));
  let found = q && !chosenTown && !chosenCategory && !smart?.town && !sp.categoria && !sp.municipio
    ? await getListings({ q, complete: true }) : [];
  if (!found.length && searchable) found = await getListings({ category, town, q: effective, complete: Boolean(category || town || effective) });
  let expanded = false;
  if (searchable && found.length === 0 && (town || category) && smart?.keywords) {
    found = await getListings({ category, town, complete: true });
    expanded = found.length > 0;
  }
  const catalogPromise = searchable ? otherCatalogHits(smart?.catalogWords ?? q, town, 60) : Promise.resolve({ events: [], offers: [], market: [] });
  // The AI is last resort only; it cannot override explicitly selected filters.
  let aiNote: string | null = null;
  if (q && q.length <= 80 && found.length === 0 && !sp.municipio && !sp.categoria && !town && !category) {
    const aiKey = searchText(q);
    let r = aiSearchMemo.get(aiKey);
    if (r === undefined) {
      r = aiJson<AiSearch>(
        await aiChat([{ role: 'user', content: 'Interpreta una búsqueda del directorio de Puerto Rico. Responde solo JSON con category, town y keywords. Categorías: ' + categories.map(c => c.slug).join(', ') + '. Búsqueda: ' + q }], { maxTokens: 120, temperature: 0 })
      );
      if (aiSearchMemo.size > 500) aiSearchMemo.clear();
      aiSearchMemo.set(aiKey, r);
    }
    const c = categories.find(c => c.slug === r?.category);
    const t = titles.find(x => searchText(x) === searchText(literal(r?.town) || ''));
    const k = literal(r?.keywords);
    if (c || t || k) {
      found = await getListings({ category: c?.slug, town: t, q: k, complete: true });
      if (found.length) aiNote = [c?.label, t, k].filter(Boolean).join(' · ');
    }
  }
  // Paid placements are shown separately; do not inherit the catalog's plan-first ordering.
  const nq = searchText(q);
  found.sort((a, b) => Number(searchText(b.name).startsWith(nq)) - Number(searchText(a.name).startsWith(nq)) || a.name.localeCompare(b.name, 'es-PR'));
  const [ratings, ads, groups, se] = await Promise.all([
    getRatings(found.map(l => l.id)), q ? activeAds('search', q, 2) : Promise.resolve([]), catalogPromise, q ? getSession() : Promise.resolve(null),
  ]);
  const filtered = applyFilters(found, ratings, filters);
  const serviceCount = filtered.filter(hit => isCatalogService(hit.l)).length;
  const count = { business: filtered.length - serviceCount, service: serviceCount, event: groups.events.length, offer: groups.offers.length, market: groups.market.length };
  const total = Object.values(count).reduce((a, b) => a + b, 0);
  const keep = { q, tipo: active === 'all' ? undefined : active, municipio: sp.municipio, categoria: sp.categoria };
  const showDirectory = active === 'all' || active === 'business' || active === 'service';
  const directory = active === 'all' ? found : found.filter(l => isCatalogService(l) === (active === 'service'));
  const cats = q ? searchCategories(q).slice(0, 8) : [];
  const catLabel = categories.find(c => c.slug === category)?.label;
  const linkParams = { ...filters, ...keep, p: undefined };

  return (
    <>
      <TopBar title="Buscar" />
      {q && <DemandCapture key={q} category={category || null} town={town || null}
        hasResults={total > 0} firstPage={active === 'all' && (!filters.p || filters.p === '1')} />}
      <section className="section">
        <SearchCatalogForm key={q} initial={q} />
        {!searchable && <div className="hscroll" style={{ gap: 8 }}>
          {['playas en Fajardo', 'dónde comer mofongo en Ponce', 'barbería en Bayamón'].map(s => (
            <Link key={s} href={href({ q: s })} className="pill-btn">{s}</Link>
          ))}
        </div>}
        {searchable && <>
          <div className={styles.filterTools} aria-label="Ajustar búsqueda">
            {town && <Link className="pill-btn" aria-label={'Quitar municipio ' + town} href={href({ ...linkParams, municipio: 'todos' })}>{town} ×</Link>}
            {catLabel && <Link className="pill-btn" aria-label={'Quitar categoría ' + catLabel} href={href({ ...linkParams, categoria: 'todas' })}>{catLabel} ×</Link>}
            <details>
              <summary className="pill-btn">Editar búsqueda</summary>
              <form action="/buscar">
                {[...Object.entries(filters), ['q', q], ['tipo', keep.tipo]].filter(([k, v]) => v && k !== 'p').map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
                <select className="pill-btn" name="municipio" defaultValue={town || 'todos'} aria-label="Municipio">
                  <option value="todos">Todos los pueblos</option>
                  {titles.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <select className="pill-btn" name="categoria" defaultValue={category || 'todas'} aria-label="Categoría de negocios y servicios">
                  <option value="todas">Todas las categorías</option>
                  {categories.map(c => <option key={c.slug} value={c.slug}>{c.label}</option>)}
                </select>
                <button className="pill-btn" type="submit">Aplicar</button>
              </form>
            </details>
          </div>
          <nav className={styles.tabs} aria-label="Tipos de resultados">
            {kinds.map(k => <Link key={k} aria-current={active === k ? 'page' : undefined}
              className={'pill-btn' + (active === k ? ' on' : '')} href={href({ ...linkParams, tipo: k === 'all' ? undefined : k })}>
              {SEARCH_KINDS[k]} · {k === 'all' ? String(total) : String(count[k]) + ((k === 'event' || k === 'offer' || k === 'market') && count[k] === 60 ? '+' : '')}
            </Link>)}
          </nav>
        </>}
        {aiNote && <span className="sub">Pichea AI interpretó: {aiNote}</span>}
        {expanded && <span className="sub">No hubo coincidencias exactas. Mostramos negocios relacionados.</span>}
        {q && <Link href={'/asistente?q=' + encodeURIComponent(q)} className="ai-pill light">✨ Pregúntale a Pichea AI</Link>}
      </section>

      {showDirectory && cats.length > 0 && active === 'all' && <section className="section">
        <div className="section-title"><h2>Categorías</h2></div>
        <div className="grid4">{cats.map(c => <CategoryChip key={c.slug} c={c} />)}</div>
      </section>}

      {searchable && showDirectory && <section className="section" data-demand-results>
        <div className="section-title"><h2>{active === 'all' ? 'Negocios y servicios' : SEARCH_KINDS[active]}</h2></div>
        <Results list={directory} ratings={ratings} sp={filters} base="/buscar" keep={keep}
          empty={<div className="empty">No hay coincidencias en esta sección. <Link href="/tareas/nueva">Pide una cotización</Link>.</div>} />
      </section>}

      {searchable && (active === 'all' || active === 'event') && <CatalogGroup title="Eventos" items={groups.events} countLimit={active === 'all' ? 6 : 60} empty={active === 'event'} />}
      {searchable && (active === 'all' || active === 'offer') && <CatalogGroup title="Ofertas" items={groups.offers} countLimit={active === 'all' ? 6 : 60} empty={active === 'offer'} />}
      {searchable && (active === 'all' || active === 'market') && <CatalogGroup title="Market" items={groups.market} countLimit={active === 'all' ? 6 : 60} empty={active === 'market'} />}
      {q && <section className="section">
        {sp.guardada ? <span className="sub">✓ Búsqueda guardada en tu cuenta.</span> : <form action={saveSearch}>
          <input type="hidden" name="q" value={q} />
          <button className="btn-s ghost" type="submit">{se ? '☆ Guardar esta búsqueda' : '☆ Entra para guardar esta búsqueda'}</button>
        </form>}
      </section>}
      {ads.length > 0 && <section className="section" aria-label="Patrocinados">
        <div className="section-title"><h2>Patrocinados</h2></div><AdBanners ads={ads} />
      </section>}
      <div style={{ height: 24 }} />
    </>
  );
}
