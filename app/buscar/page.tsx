import Link from 'next/link';
import Icon from '@/components/Icon';
import TopBar from '@/components/TopBar';
import CategoryChip from '@/components/CategoryChip';
import { ListingRow } from '@/components/ListingCard';
import { categories, searchCategories } from '@/lib/data';
import { getListings } from '@/lib/db';
import { TOWNS } from '@/lib/towns';
import { getSession } from '@/lib/auth';
import { saveSearch } from '@/app/actions/more';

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

type SP = { q?: string; v?: string; r?: string; f?: string; o?: string; guardada?: string };

export default async function Buscar({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { q = '' } = sp;
  const query = q.trim();
  const smart = query ? understand(query) : null;
  let found = query ? await getListings({ q: query }) : [];
  if (smart && found.length === 0 && (smart.town || smart.category)) {
    found = await getListings({ category: smart.category, town: smart.town, q: smart.keywords || undefined });
    if (found.length === 0 && smart.keywords) found = await getListings({ category: smart.category, town: smart.town });
  }
  // Filtros adaptivos y orden
  if (sp.v) found = found.filter((l) => l.verified);
  if (sp.r) found = found.filter((l) => l.bookable);
  if (sp.f) found = found.filter((l) => l.photo_url || (l.gallery && l.gallery.length));
  if (sp.o === 'nombre') found = [...found].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  if (sp.o === 'vistos') found = [...found].sort((a, b) => (b.views || 0) - (a.views || 0));
  if (sp.o === 'precio') found = [...found].sort((a, b) => Number(a.price_from || a.price_day || 9e9) - Number(b.price_from || b.price_day || 9e9));
  const se = query ? await getSession() : null;
  const link = (patch: Partial<SP>) => {
    const p = new URLSearchParams();
    const next = { q, v: sp.v, r: sp.r, f: sp.f, o: sp.o, ...patch };
    for (const [k, v] of Object.entries(next)) if (v) p.set(k, v);
    return `/buscar?${p.toString()}`;
  };
  const cats = searchCategories(q);
  const catLabel = smart?.category ? categories.find((c) => c.slug === smart.category)?.label : null;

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
        {!query && (
          <div className="hscroll" style={{ gap: 8 }}>
            {['playas en Fajardo', 'botes en La Parguera', 'dónde comer en Viejo San Juan', 'barbería en Bayamón', 'museos en Ponce'].map((s) => (
              <Link key={s} href={`/buscar?q=${encodeURIComponent(s)}`} className="pill-btn" style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                {s}
              </Link>
            ))}
          </div>
        )}
        {smart && (smart.town || catLabel) && (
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
          <div className="hscroll" style={{ gap: 8 }}>
            {[
              ['v', 'Verificados'],
              ['r', 'Con reservas'],
              ['f', 'Con fotos'],
            ].map(([k, label]) => {
              const on = Boolean(sp[k as 'v' | 'r' | 'f']);
              return (
                <Link key={k} href={link({ [k]: on ? undefined : '1' })} className={`pill-btn${on ? ' on' : ''}`} style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                  {on ? '✓ ' : ''}
                  {label}
                </Link>
              );
            })}
            {[
              ['', 'Relevancia'],
              ['vistos', 'Más vistos'],
              ['precio', 'Precio'],
              ['nombre', 'A–Z'],
            ].map(([k, label]) => (
              <Link key={k || 'rel'} href={link({ o: k || undefined })} className={`pill-btn${(sp.o || '') === k ? ' on' : ''}`} style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                {label}
              </Link>
            ))}
          </div>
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

      {q && (
        <section className="section">
          <div className="section-title">
            <h2>Negocios</h2>
            <span className="sub">{found.length} resultados</span>
          </div>
          {found.length > 0 ? (
            <div className="list">
              {found.map((l) => (
                <ListingRow key={l.id} l={l} />
              ))}
            </div>
          ) : (
            <div className="empty">
              No hay negocios para “{q}” todavía. Prueba en <Link href={`/clasificados?q=${encodeURIComponent(q)}`}>Clasificados</Link> o{' '}
              <Link href="/tareas/nueva">pide un servicio</Link>.
            </div>
          )}
        </section>
      )}
      <div style={{ height: 24 }} />
    </>
  );
}
