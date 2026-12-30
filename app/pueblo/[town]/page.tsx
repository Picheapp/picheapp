import Link from 'next/link';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { ListingRow } from '@/components/ListingCard';
import { Sec } from '@/components/Dash';
import { getListings } from '@/lib/db';
import { TOWNS, townSlug } from '@/lib/towns';
import { guidePaths } from '@/lib/editorial-guides';

export const revalidate = 600;

function nameFromSlug(slug: string) {
  const k = Object.keys(TOWNS).find((t) => townSlug(t) === slug);
  return k ? k.replace(/\b\p{L}/gu, (c) => c.toUpperCase()) : null;
}

export async function generateMetadata({ params }: { params: Promise<{ town: string }> }) {
  const { town } = await params;
  const n = nameFromSlug(town);
  return n ? { title: `Negocios en ${n}, Puerto Rico — Pichea`, description: `Restaurantes, servicios, playas y negocios en ${n}, Puerto Rico.` } : {};
}

export default async function Pueblo({ params }: { params: Promise<{ town: string }> }) {
  const { town } = await params;
  const n = nameFromSlug(town);
  if (!n) notFound();
  const items = await getListings({ town: n, mergeDuplicates: true });
  return (
    <>
      <TopBar title={n} back="/explorar" />
      <Sec title={`Negocios en ${n}`} right={<span className="sub">{items.length}</span>} last>
        {town === 'san-juan' && <p><Link href={guidePaths.restaurants}>Guía de restaurantes en San Juan</Link></p>}
        {town === 'caguas' && <p><Link href={guidePaths.caguas}>Guía de restaurantes en Caguas</Link></p>}
        {items.length === 0 ? (
          <div className="panel">
            <p>Todavía no hay negocios en {n}. ¿Tienes uno?</p>
            <Link href="/publicar" className="cta" style={{ height: 46, fontSize: 15 }}>
              Publicar mi negocio
            </Link>
          </div>
        ) : (
          <div className="list">
            {items.map((l) => (
              <ListingRow key={l.id} l={l} />
            ))}
          </div>
        )}
      </Sec>
    </>
  );
}
