import Link from 'next/link';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { ListingRow } from '@/components/ListingCard';
import { categories, getCategory } from '@/lib/data';
import { getListings } from '@/lib/db';

export const revalidate = 60;

export function generateStaticParams() {
  return categories.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = getCategory(slug);
  return { title: c ? `${c.label} — Pichea` : 'Pichea' };
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const cat = getCategory(slug);
  if (!cat) notFound();

  const items = await getListings({ category: cat.slug });

  return (
    <>
      <TopBar title={cat.label} back="/explorar" />
      <section className="section">
        {items.length > 0 ? (
          <>
            <span className="sub">
              {items.length} {items.length === 1 ? 'resultado' : 'resultados'} en Puerto Rico
            </span>
            <div className="list">
              {items.map((l) => (
                <ListingRow key={l.id} l={l} />
              ))}
            </div>
          </>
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
