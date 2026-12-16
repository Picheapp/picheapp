import Link from 'next/link';
import Icon from '@/components/Icon';
import CatIcon from '@/components/CatIcon';
import { Empty, Sec } from '@/components/Dash';
import Off from '@/components/Off';
import { featureOn, db, money } from '@/lib/auth';
import { CLASSIFIED_CATS, ccat } from '@/lib/market';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Clasificados — Pichea', description: 'Compra y vende autos, casas, artículos y empleos en Puerto Rico.' };

type C = { id: string; title: string; category: string; price: number | null; town: string; photo_url: string | null; boosted: boolean };

export default async function Clasificados({ searchParams }: { searchParams: Promise<{ cat?: string; q?: string }> }) {
  if (!(await featureOn('feature_marketplace'))) return <Off name="Clasificados" />;
  const { cat, q } = await searchParams;
  const c = db();
  let items: C[] = [];
  if (c) {
    let query = c.from('classifieds').select('id,title,category,price,town,photo_url,boosted').eq('status', 'approved');
    if (cat) query = query.eq('category', cat);
    if (q) query = query.ilike('title', `%${q.replace(/[%,()]/g, ' ')}%`);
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
          <input name="q" defaultValue={q} placeholder="Autos, casas, celulares…" aria-label="Buscar clasificados" />
          {cat && <input type="hidden" name="cat" value={cat} />}
          <button type="submit" aria-label="Buscar">
            <Icon name="search" size={18} />
          </button>
        </form>
      </header>
      <Sec>
        <div className="tabs">
          <Link href="/clasificados" className={`pill-btn${!cat ? ' on' : ''}`} style={{ display: 'flex', alignItems: 'center' }}>
            Todo
          </Link>
          {CLASSIFIED_CATS.map((k) => (
            <Link key={k.slug} href={`/clasificados?cat=${k.slug}`} className={`pill-btn${cat === k.slug ? ' on' : ''}`} style={{ display: 'flex', alignItems: 'center' }}>
              {k.label}
            </Link>
          ))}
        </div>
      </Sec>
      <Sec last>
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
