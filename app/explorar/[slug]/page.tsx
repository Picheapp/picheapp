import { publicUrl, siteSections } from '@/lib/public-sections';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import Results from '@/components/Results';
import { getCategory } from '@/lib/data';
import { guidePaths } from '@/lib/editorial-guides';
import { getListings, getRatings } from '@/lib/db';
import { FILTER_KEYS, type FilterParams } from '@/lib/filters';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = getCategory(slug);
  if (!c) return { title: 'Pichea' };
  const path = `/explorar/${c.slug}`;
  return {
    title: `${c.label} en Puerto Rico — Pichea`,
    description: siteSections.find(s => s.path === path)?.description,
    alternates: { canonical: publicUrl(path) },
  };
}

export default async function CategoryPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<FilterParams> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const cat = getCategory(slug);
  if (!cat) notFound();

  const items = await getListings({ category: cat.slug });
  const ratings = await getRatings(items.map((l) => l.id));
  const filters: FilterParams = Object.fromEntries(FILTER_KEYS.map((k) => [k, sp[k]]));

  return (
    <>
      <TopBar title={cat.label} back="/explorar" />
      <section className="section">
        {cat.slug === 'restaurantes' && (
          <nav className="row gap-8" style={{ flexWrap: 'wrap', marginBottom: 10 }} aria-label="Guías de restaurantes">
            <Link className="pill-btn" href={guidePaths.restaurants}>Dónde comer en San Juan</Link>
            <Link className="pill-btn" href={guidePaths.caguas}>Dónde comer en Caguas</Link>
          </nav>
        )}
        {items.length > 0 ? (
          <Results rentals={cat.slug === 'alquileres'} list={items} ratings={ratings} sp={filters} base={`/explorar/${cat.slug}`} />
        ) : (
          <div className="panel" style={{ marginTop: 8 }}>
            <h3>Todavía no hay negocios en {cat.label}</h3>
            <p>¿Conoces uno o tienes uno? Publícalo gratis y sé el primero en esta categoría.</p>
            <Link href={`/publicar?categoria=${cat.slug}`} className="cta" style={{ height: 48, fontSize: 15 }}>
              Publicar en {cat.label}
            </Link>
          </div>
        )}
      </section>
      <div style={{ height: 24 }} />
    </>
  );
}
