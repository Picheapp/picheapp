import Link from 'next/link';
import Icon from '@/components/Icon';
import CategoryChip from '@/components/CategoryChip';
import HeroSlider from '@/components/HeroSlider';
import { ListingCard, ListingRow } from '@/components/ListingCard';
import { categories } from '@/lib/data';
import { getListings } from '@/lib/db';
import AdBanners from '@/components/AdBanners';
import { activeAds } from '@/lib/ads';
import Stories, { type StoryItem } from '@/components/Stories';
import { createAdminClient } from '@/lib/supabase/server';

export const revalidate = 60;

const ROWS = [
  { title: 'Dónde comer', cats: ['restaurantes'] },
  { title: 'Playas', cats: ['playas'] },
  { title: 'Atracciones y aventura', cats: ['atracciones'] },
  { title: 'Botes y tours', cats: ['botes'] },
  { title: 'Eventos y conciertos', cats: ['eventos'] },
  { title: 'Salir de noche', cats: ['vida-nocturna'] },
  { title: 'Museos', cats: ['museos'] },
  { title: 'Compras', cats: ['compras'] },
  { title: 'Para la familia', cats: ['familia'] },
  { title: 'Supermercados y farmacias', cats: ['supermercados', 'farmacias'] },
];

const POPULAR_SLUGS = ['restaurantes', 'playas', 'atracciones', 'vida-nocturna', 'compras', 'museos', 'botes', 'familia'];

export default async function Home() {
  const [listings, ads] = await Promise.all([getListings(), activeAds('home')]);
  let stories: StoryItem[] = [];
  const adb = createAdminClient();
  if (adb) {
    const { data } = await adb.from('stories').select('id,url,kind,caption,listing_id,listings(name,photo_url)').gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(30);
    const seen = new Set<string>();
    stories = ((data as unknown as (StoryItem & { listings: { name: string; photo_url: string | null } | null })[]) || [])
      .map((x) => ({ id: x.id, url: x.url, kind: x.kind, caption: x.caption, listing_id: x.listing_id, name: x.listings?.name, logo: x.listings?.photo_url }))
      .filter((x) => (seen.has(x.listing_id) ? false : (seen.add(x.listing_id), true)));
  }
  const main = categories.filter((c) => c.section === 'principal');
  const POPULAR = POPULAR_SLUGS.map((slug) => categories.find((c) => c.slug === slug)).filter((c): c is (typeof categories)[number] => Boolean(c));
  const featured = listings.filter((l) => l.featured);
  const promoted = listings.filter((l) => l.plan && l.plan !== 'free');

  return (
    <>
      <header className="home-top">
        <div className="row between home-brand">
          <div className="logo">
            <img src="/logo-192.png" alt="Pichea" width={38} height={38} style={{ borderRadius: 11, background: "#000", objectFit: "cover" }} />
            <span className="logo-word">PICHEA</span>
          </div>
          <div className="row gap-8">
            <Link href="/mensajes" className="round-btn" aria-label="Mensajes">
              <Icon name="chat" size={20} />
            </Link>
            <Link href="/perfil?tab=notificaciones" className="round-btn" aria-label="Notificaciones">
              <Icon name="bell" size={20} />
            </Link>
          </div>
        </div>
        <h1>
          Descubre lo que{' '}
          <br />
          hay cerca de ti
        </h1>
        <p className="home-lead">Negocios, servicios, lugares y eventos de Puerto Rico, todo en un solo lugar.</p>
        <form className="search search-v3" action="/buscar" role="search">
          <Icon name="search" size={20} />
          <input name="q" placeholder="Busca negocios, servicios o lugares…" aria-label="Buscar" />
          <Link href="/buscar" className="search-filter" aria-label="Filtros">
            <Icon name="sliders" size={18} />
          </Link>
        </form>
        <Link href="/asistente" className="ai-pill">
          ✨ Pregúntale a Pichea AI
        </Link>
      </header>

      {stories.length > 0 && (
        <section className="section">
          <Stories items={stories} showNames />
        </section>
      )}

      {ads.length > 0 && (
        <section className="section">
          <AdBanners ads={ads} />
        </section>
      )}

      <section className="section home-cats">
        <div className="hscroll">
          {main.map((c) => (
            <CategoryChip key={c.slug} c={c} />
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-title">
          <h2>Populares cerca de ti</h2>
          <Link href="/explorar">Ver todo</Link>
        </div>
        <div className="hscroll ptiles">
          {POPULAR.map((t) => (
            <Link key={t.slug} href={`/explorar/${t.slug}`} className="ptile">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {t.photo ? <img src={t.photo} alt="" loading="lazy" className="cover" /> : null}
              <span className="ptile-label">
                {t.label} <Icon name="chevron" size={14} stroke={2.6} />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-title">
          <h2>Negocios destacados</h2>
          <Link href="/explorar">Ver todo</Link>
        </div>
        <div className="list flist">
          {featured.slice(0, 6).map((l) => (
            <ListingRow key={l.id} l={l} />
          ))}
        </div>
      </section>

      <section className="section">
        <HeroSlider />
      </section>

      <section className="section">
        <div className="hub">
          <Link href="/mapa">
            <i style={{ background: '#FFF4D6', color: '#8A5A00' }}>MAP</i>
            <b>Mapa</b>
            <span>Negocios cerca de ti</span>
          </Link>
          <Link href="/tareas">
            <i style={{ background: '#E4F2E7', color: '#1E6B3E' }}>PRO</i>
            <b>Servicios</b>
            <span>Pide cotizaciones gratis</span>
          </Link>
          <Link href="/eventos">
            <i style={{ background: '#F1E8FD', color: '#6B21A8' }}>TIX</i>
            <b>Eventos</b>
            <span>Boletos con QR</span>
          </Link>
          <Link href="/clasificados">
            <i style={{ background: '#E0F4FA', color: '#0F6E8C' }}>CL</i>
            <b>Clasificados</b>
            <span>Compra y vende</span>
          </Link>
        </div>
      </section>

      {promoted.length > 0 && (
        <section className="section">
          <div className="section-title">
            <h2>⭐ Recomendados</h2>
            <span className="sub">Patrocinado</span>
          </div>
          <div className="hscroll">
            {promoted.map((l) => (
              <ListingCard key={l.id} l={l} />
            ))}
          </div>
        </section>
      )}


      <section className="section">
        <Link href="/publicar" className="addbar">
          <span>
            <b>Añadir listado</b>
            <small>Negocio, servicio, propiedad y más</small>
          </span>
          <span className="addbtn">Click aquí</span>
        </Link>
      </section>

      {ROWS.map((r) => {
        const items = listings.filter((l) => r.cats.includes(l.category)).slice(0, 12);
        if (items.length === 0) return null;
        return (
          <section key={r.title} className="section">
            <div className="section-title">
              <h2>{r.title}</h2>
              <Link href={`/explorar/${r.cats[0]}`}>Ver todos</Link>
            </div>
            <div className="hscroll">
              {items.map((l) => (
                <ListingCard key={l.id} l={l} />
              ))}
            </div>
          </section>
        );
      })}

      <section className="section" style={{ paddingBottom: 24 }}>
        <div className="panel">
          <h3>¿Tienes un negocio?</h3>
          <p>Publícalo en Pichea y recibe clientes por chat, llamadas y reservas.</p>
          <Link href="/publicar" className="cta" style={{ height: 48, fontSize: 15 }}>
            Publica tu negocio
          </Link>
        </div>
      </section>
    </>
  );
}
