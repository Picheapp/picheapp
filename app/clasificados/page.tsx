import Link from 'next/link';
import Icon from '@/components/Icon';
import CatIcon from '@/components/CatIcon';
import { Empty, Sec } from '@/components/Dash';
import Off from '@/components/Off';
import { featureOn, db, money } from '@/lib/auth';
import { CLASSIFIED_CATS, ccat } from '@/lib/market';
import { TOWNS } from '@/lib/towns';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Clasificados — Pichea', description: 'Compra y vende autos, casas, artículos y empleos en Puerto Rico.' };

type C = { id: string; title: string; category: string; price: number | null; town: string; photo_url: string | null; boosted: boolean };

function filterUrl(cat?: string, q?: string, town?: string) {
  const p = new URLSearchParams();
  if (cat) p.set('cat', cat);
  if (q) p.set('q', q);
  if (town) p.set('town', town);
  return p.size ? '/clasificados?' + p.toString() : '/clasificados';
}

export default async function Clasificados({ searchParams }: { searchParams: Promise<{ cat?: string; q?: string; town?: string }> }) {
  if (!(await featureOn('feature_marketplace'))) return <Off name="Clasificados" />;
  const { cat, q = '', town = '' } = await searchParams;
  const selectedTown = Object.keys(TOWNS).find((t) => t.toLowerCase() === town.toLowerCase()) || '';
  const queryText = q.trim().slice(0, 60);
  const c = db();
  let items: C[] = [];
  if (c) {
    let query = c.from('classifieds').select('id,title,category,price,town,photo_url,boosted').eq('status', 'approved');
    if (cat && CLASSIFIED_CATS.some((k) => k.slug === cat)) query = query.eq('category', cat);
    if (selectedTown) query = query.eq('town', selectedTown);
    if (queryText) query = query.ilike('title', '%' + queryText.replace(/[%,()]/g, ' ') + '%');
    const { data } = await query.order('boosted', { ascending: false }).order('created_at', { ascending: false }).limit(120);
    items = (data as C[]) || [];
  }
  return (
    <>
      <header className="hero">
        <div className="row between">
          <h1 style={{ fontSize: 24 }}>Clasificados</h1>
          <Link href="/vender/nuevo" className="icon-btn" aria-label="Vender algo">
            <Icon name="plus" size={20} stroke={2.4} />
          </Link>
        </div>
        <form className="search" action="/clasificados" role="search">
          <Icon name="search" size={20} />
          <input name="q" defaultValue={queryText} placeholder="Autos, casas, celulares…" aria-label="Buscar clasificados" />
          {cat && <input type="hidden" name="cat" value={cat} />}
          {selectedTown && <input type="hidden" name="town" value={selectedTown} />}
          <button type="submit" aria-label="Buscar">
            <Icon name="search" size={18} />
          </button>
        </form>
        <form action="/clasificados" className="classified-filters">
          <input type="hidden" name="q" value={queryText} />
          {cat && <input type="hidden" name="cat" value={cat} />}
          <label htmlFor="classified-town">Pueblo</label>
          <select id="classified-town" name="town" defaultValue={selectedTown}>
            <option value="">Todos los pueblos</option>
            {Object.keys(TOWNS).sort((a, b) => a.localeCompare(b, 'es')).map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <button className="btn-s" type="submit">Aplicar</button>
          {(selectedTown || queryText || cat) && <Link href="/clasificados" className="event-clear">Quitar filtros</Link>}
        </form>
      </header>
      <Sec>
        <div className="tabs">
          <Link href={filterUrl(undefined, queryText, selectedTown)} className={`pill-btn${!cat ? ' on' : ''}`} style={{ display: 'flex', alignItems: 'center' }}>
            Todo
          </Link>
          {CLASSIFIED_CATS.map((k) => (
            <Link key={k.slug} href={filterUrl(k.slug, queryText, selectedTown)} className={`pill-btn${cat === k.slug ? ' on' : ''}`} style={{ display: 'flex', alignItems: 'center' }}>
              {k.label}
            </Link>
          ))}
        </div>
      </Sec>
      <Sec last>
        <div className="market-results-note">{items.length} anuncio(s){selectedTown ? ' · ' + selectedTown : ''}</div>
        {items.length === 0 ? (
          <Empty cta={{ href: '/vender/nuevo', label: 'Publicar el primer anuncio' }}>No hay anuncios aquí todavía.</Empty>
        ) : (
          <div className="grid2">
            {items.map((it) => {
              const k = ccat(it.category);
              return (
                <Link key={it.id} href={`/clasificados/${it.id}`} className="ccard">
                  <div className="ph" style={it.photo_url ? { backgroundImage: `url(${it.photo_url})` } : { background: k.bg, color: k.fg }}>
                    {!it.photo_url && <CatIcon name={k.ic} size={34} />}
                  </div>
                  <div className="bd">
                    {it.boosted && <span style={{ color: '#F52235', fontWeight: 800, fontSize: 11 }}>DESTACADO</span>}
                    <span className="price">{it.price ? money(it.price) : 'Consultar'}</span>
                    <b>{it.title}</b>
                    <span>
                      {k.label} · {it.town}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </Sec>
    </>
  );
}
