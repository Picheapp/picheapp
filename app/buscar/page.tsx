import Link from 'next/link';
import Icon from '@/components/Icon';
import TopBar from '@/components/TopBar';
import CategoryChip from '@/components/CategoryChip';
import Results from '@/components/Results';
import { categories, searchCategories } from '@/lib/data';
import { getListings, getRatings } from '@/lib/db';
import { FILTER_KEYS, type FilterParams } from '@/lib/filters';
import { TOWNS } from '@/lib/towns';
import { ftime, getSession, money } from '@/lib/auth';
import { saveSearch } from '@/app/actions/more';
import { aiChat, aiJson } from '@/lib/ai';
import AdBanners from '@/components/AdBanners';
import { activeAds } from '@/lib/ads';
import { createAdminClient } from '@/lib/supabase/server';

type Ev = { id: string; title: string; starts_at: string; venue: string | null; town: string | null; price: number; photo_url: string | null };

/** Eventos aprobados y futuros que casan con la búsqueda, con su precio (Listeo 2.4: precios de eventos en la búsqueda). */
async function searchEvents(q: string): Promise<Ev[]> {
  const c = createAdminClient();
  if (!c || !q) return [];
  const safe = q.replace(/[%,()*]/g, ' ').trim().slice(0, 60);
  if (!safe) return [];
  const { data } = await c
    .from('events')
    .select('id,title,starts_at,venue,town,price,photo_url')
    .eq('status', 'approved')
    .gte('starts_at', new Date().toISOString())
    .or(`title.ilike.%${safe}%,venue.ilike.%${safe}%,town.ilike.%${safe}%,description.ilike.%${safe}%`)
    .order('starts_at')
    .limit(8);
  return (data as Ev[]) || [];
}

export const metadata = { title: 'Buscar — Pichea' };

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const STOP = new Set(['en', 'de', 'la', 'el', 'los', 'las', 'un', 'una', 'para', 'cerca', 'donde', 'quiero', 'busco', 'necesito', 'por', 'con', 'y', 'a', 'mi', 'me', 'hay', 'que', 'algo', 'lugar', 'sitio', 'bueno', 'buena', 'buenos', 'mejor', 'mejores']);
const SYN: Record<string, string> = {
  comer: 'restaurantes', comida: 'restaurantes', cenar: 'restaurantes', almorzar: 'restaurantes', pizza: 'restaurantes', mofongo: 'restaurantes', cafe: 'restaurantes',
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
    if (n.includes(norm(t))) {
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
  const keywords = words.filter((w) => !SYN[w] && !categories.some((c) => norm(c.label).startsWith(w) || c.slug === w)).join(' ');
  return { town, category, keywords };
}

type SP = FilterParams & { q?: string; cat?: string; town?: string; guardada?: string };

export default async function Buscar({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { q = '' } = sp;
  const query = q.trim();
  const smart = query ? understand(query) : null;
  const selectedCat = categories.some((c) => c.slug === sp.cat) ? sp.cat : undefined;
  const selectedTown = Object.keys(TOWNS).find((t) => t.toLowerCase() === (sp.town || '').toLowerCase());
  const hasManualFilters = Boolean(selectedCat || selectedTown);
  let found = query || hasManualFilters ? await getListings({ q: query || undefined, category: selectedCat, town: selectedTown }) : [];
  if (smart && !hasManualFilters && found.length === 0 && (smart.town || smart.category)) {
    found = await getListings({ category: smart.category, town: smart.town, q: smart.keywords || undefined });
    if (found.length === 0 && smart.keywords) found = await getListings({ category: smart.category, town: smart.town });
  }
  // Búsqueda con IA: si no encontramos nada, Pichea AI interpreta la frase (sinónimos, inglés, errores).
  let aiNote: string | null = null;
  if (query && !hasManualFilters && found.length === 0) {
    const r = aiJson<{ category?: string; town?: string; keywords?: string }>(
      await aiChat(
        [
          {
            role: 'user',
            content: `Interpreta esta búsqueda de un directorio de Puerto Rico y responde SOLO JSON {"category": uno de [${categories.map((c) => c.slug).join(', ')}] o "", "town": pueblo de PR o "", "keywords": 1-2 palabras clave en español o ""}. Búsqueda: "${query.slice(0, 200)}"`,
          },
        ],
        { maxTokens: 120, temperature: 0 },
      ),
    );
    if (r) {
      const cat = categories.some((c) => c.slug === r.category) ? r.category : undefined;
      const town = r.town ? r.town.toLowerCase() : undefined;
      found = await getListings({ category: cat, town, q: r.keywords || undefined });
      if (found.length === 0 && (cat || town)) found = await getListings({ category: cat, town });
      if (found.length) aiNote = [cat && categories.find((c) => c.slug === cat)?.label, town && `en ${r.town}`, r.keywords && `“${r.keywords}”`].filter(Boolean).join(' ');
    }
  }
  const [ratings, ads, events] = await Promise.all([getRatings(found.map((l) => l.id)), activeAds('search', query, 2), searchEvents(query)]);
  const filters: FilterParams = Object.fromEntries(FILTER_KEYS.map((k) => [k, sp[k]]));
  const se = query ? await getSession() : null;
  const cats = searchCategories(q);
  const catLabel = (selectedCat || smart?.category) ? categories.find((c) => c.slug === (selectedCat || smart?.category))?.label : null;

  return (
    <>
      <TopBar title="Buscar" />
      <section className="section">
        <form className="search soft" action="/buscar" role="search">
          <Icon name="search" size={18} />
          <input name="q" defaultValue={q} placeholder="Ej: dónde comer mofongo en Ponce" aria-label="Buscar" autoFocus />
          <button type="submit" aria-label="Buscar">
            <Icon name="search" size={18} />
          </button>
        </form>
        <form className="search-filters" action="/buscar" method="get">
          {query && <input type="hidden" name="q" value={query} />}
          <label><span>Categoría</span>
            <select name="cat" defaultValue={selectedCat || ''}>
              <option value="">Todas</option>
              {categories.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
            </select>
          </label>
          <label><span>Pueblo</span>
            <select name="town" defaultValue={selectedTown || ''}>
              <option value="">Todos</option>
              {Object.keys(TOWNS).sort((a, b) => a.localeCompare(b, 'es')).map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          <button className="btn-s navy" type="submit">Aplicar</button>
          {hasManualFilters && <Link className="search-clear" href={query ? `/buscar?q=${encodeURIComponent(query)}` : '/buscar'}>Quitar</Link>}
        </form>
        {!query && (
          <div className="hscroll" style={{ gap: 8 }}>
            {['playas en Fajardo', 'botes en La Parguera', 'dónde comer en Viejo San Juan', 'barbería en Bayamón', 'museos en Ponce'].map((s) => (
              <Link key={s} href={`/buscar?q=${encodeURIComponent(s)}`} className="pill-btn" style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                {s}
              </Link>
            ))}
          </div>
        )}
        <Link href={query ? `/asistente?q=${encodeURIComponent(query)}` : '/asistente'} className="ai-pill light">
          ✨ Pregúntale a Pichea AI
        </Link>
        {aiNote && <span className="sub">✨ Pichea AI entendió: {aiNote}</span>}
        {smart && !aiNote && (smart.town || catLabel) && (
          <span className="sub">
            Entendimos: {catLabel ? <b>{catLabel}</b> : 'todo'}
            {smart.town ? (
              <>
                {' '}
                en <b style={{ textTransform: 'capitalize' }}>{smart.town}</b>
              </>
            ) : null}
            {smart.keywords ? ` · “${smart.keywords}”` : ''}
          </span>
        )}
      </section>

      {cats.length > 0 && (
        <section className="section">
          <div className="section-title">
            <h2>Categorías</h2>
          </div>
          <div className="grid4">
            {cats.map((c) => (
              <CategoryChip key={c.slug} c={c} />
            ))}
          </div>
        </section>
      )}

      {q && (
        <section className="section">
          {sp.guardada ? (
            <span className="sub">✓ Búsqueda guardada en tu cuenta.</span>
          ) : (
            <form action={saveSearch}>
              <input type="hidden" name="q" value={q} />
              <button className="btn-s ghost" type="submit">
                {se ? '☆ Guardar esta búsqueda' : '☆ Entra para guardar esta búsqueda'}
              </button>
            </form>
          )}
        </section>
      )}

      {ads.length > 0 && (
        <section className="section">
          <AdBanners ads={ads} />
        </section>
      )}

      {events.length > 0 && (
        <section className="section">
          <div className="section-title">
            <h2>Eventos</h2>
          </div>
          <div className="hscroll" style={{ gap: 10 }}>
            {events.map((e) => (
              <Link key={e.id} href={`/eventos/${e.id}`} className="card" style={{ minWidth: 220, padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                {e.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={e.photo_url} alt="" style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover' }} />
                ) : (
                  <div style={{ aspectRatio: '16/9', background: '#141414', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900 }}>TIX</div>
                )}
                <div style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <b style={{ fontSize: 14 }}>{e.title}</b>
                  <span className="sub" style={{ textTransform: 'capitalize' }}>{ftime(e.starts_at)}</span>
                  <span className="price">{Number(e.price) > 0 ? `Desde ${money(e.price)}` : 'Gratis'}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {(query || selectedCat || selectedTown) && (
        <section className="section">
          <div className="section-title">
            <h2>Negocios</h2>
          </div>
          <Results
            list={found}
            ratings={ratings}
            sp={filters}
            base="/buscar"
            keep={{ q: query, cat: selectedCat, town: selectedTown }}
            empty={
              <div className="empty">
                {query ? `No hay negocios para “${query}” todavía.` : 'No hay negocios con estos filtros todavía.'} Prueba en <Link href={`/clasificados?q=${encodeURIComponent(q)}`}>Clasificados</Link> o{' '}
                <Link href="/tareas/nueva">pide un servicio</Link>.
              </div>
            }
          />
        </section>
      )}
      <div style={{ height: 24 }} />
    </>
  );
}
