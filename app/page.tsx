import Link from 'next/link';
import Icon from '@/components/Icon';
import CategoryChip from '@/components/CategoryChip';
import HeroSlider from '@/components/HeroSlider';
import { ListingCard } from '@/components/ListingCard';
import { categories, hashtags } from '@/lib/data';
import { getListings } from '@/lib/db';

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

export default async function Home() {
  const listings = await getListings();
  const main = categories.filter((c) => c.section === 'principal');
  const featured = listings.filter((l) => l.featured);
  const promoted = listings.filter((l) => l.plan && l.plan !== 'free');

  return (
    <>
      <header className="hero home-hero">
        <div className="row between">
          <div className="logo">
            <img src="/logo-192.png" alt="Pichea" width={40} height={40} style={{ borderRadius: 11, background: "#000", objectFit: "cover" }} />
            <span className="logo-word">PICHEA</span>
          </div>
          <div className="row gap-8">
            <Link href="/perfil?tab=notificaciones" className="icon-btn" aria-label="Notificaciones">
              <Icon name="bell" size={20} />
            </Link>
            <Link href="/mensajes" className="icon-btn" aria-label="Mensajes">
              <Icon name="chat" size={20} />
            </Link>
          </div>
        </div>
        <div className="loc">
          <Icon name="pin" size={14} /> Puerto Rico
        </div>
        <h1>
          Encuentra todo{' '}
          <br />
          en la isla.
        </h1>
        <p className="home-lead">Negocios verificados, servicios, alquileres, eventos y marketplace de Puerto Rico.</p>
        <form className="search" action="/buscar" role="search">
          <Icon name="search" size={20} />
          <input name="q" placeholder="Negocios, servicios, alquileres…" aria-label="Buscar" />
          <button type="submit" aria-label="Buscar">
            <Icon name="filter" size={18} />
          </button>
        </form>
        <div className="hscroll" style={{ margin: '0 -20px', padding: '0 20px' }}>
          {hashtags.map((t) => (
            <Link key={t} href={`/buscar?q=${encodeURIComponent(t)}`} className="tag">
              #{t}
            </Link>
          ))}
        </div>
      </header>

      <section className="section home-cats">
        <div className="hscroll">
          {main.map((c) => (
            <CategoryChip key={c.slug} c={c} />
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
        <div className="section-title">
          <h2>Negocios destacados</h2>
          <Link href="/explorar">Ver todos</Link>
        </div>
        <div className="hscroll">
          {featured.map((l) => (
            <ListingCard key={l.id} l={l} />
          ))}
        </div>
      </section>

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
