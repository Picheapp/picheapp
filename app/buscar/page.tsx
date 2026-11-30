import Link from 'next/link';
import Icon from '@/components/Icon';
import TopBar from '@/components/TopBar';
import CategoryChip from '@/components/CategoryChip';
import { ListingRow } from '@/components/ListingCard';
import { categories, searchCategories } from '@/lib/data';
import { getListings } from '@/lib/db';
import { TOWNS } from '@/lib/towns';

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

export default async function Buscar({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = '' } = await searchParams;
  const query = q.trim();
  const smart = query ? understand(query) : null;
  let found = query ? await getListings({ q: query }) : [];
  if (smart && found.length === 0 && (smart.town || smart.category)) {
    found = await getListings({ category: smart.category, town: smart.town, q: smart.keywords || undefined });
    if (found.length === 0 && smart.keywords) found = await getListings({ category: smart.category, town: smart.town });
  }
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
