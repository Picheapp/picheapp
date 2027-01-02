import { publicUrl, siteSections } from '@/lib/public-sections';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import Results from '@/components/Results';
import { categories, getCategory } from '@/lib/data';
import SubcategoryRail from '@/components/SubcategoryRail';
import styles from '@/components/subcategory-rail.module.css';
import { RENTAL_CROSS_CATEGORIES, isRentalListing } from '@/lib/rental-types';
import { filterSubcategory, getSubcategories, subcategoryHref } from '@/lib/subcategories';

const serviceCategories = categories.filter(c => c.section === 'servicios');
const resolveCategory = (slug: string) => slug === 'servicios' ? { slug, label: 'Servicios Pro' } : getCategory(slug);
type CategoryFilters = FilterParams & { sub?: string };
import { getListings, getRatings } from '@/lib/db';
import { FILTER_KEYS, type FilterParams } from '@/lib/filters';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = resolveCategory(slug);
  if (!c) return { title: 'Pichea' };
  const path = `/explorar/${c.slug}`;
  return {
    title: `${c.label} en Puerto Rico — Pichea`,
    description: siteSections.find(s => s.path === path)?.description,
    alternates: { canonical: publicUrl(path) },
  };
}

export default async function CategoryPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<CategoryFilters> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const cat = resolveCategory(slug);
  if (!cat) notFound();

  const allServices = cat.slug === 'servicios';
  const isRentals = cat.slug === 'alquileres';
  const found = await getListings(allServices ? { categories: serviceCategories.map(c => c.slug), complete: true } : isRentals ? { categories: [cat.slug, ...RENTAL_CROSS_CATEGORIES], complete: true } : { category: cat.slug, complete: true });
  const items = isRentals ? found.filter(isRentalListing) : found;
  const filters: FilterParams = Object.fromEntries(FILTER_KEYS.map((k) => [k, typeof sp[k] === 'string' ? sp[k] : undefined]));
  const base = `/explorar/${cat.slug}`;
  const groups = getSubcategories(cat.slug, cat.label, items, serviceCategories);
  const selected = typeof sp.sub === 'string' ? groups.find(g => g.slug === sp.sub) : undefined;
  const subItems = selected ? filterSubcategory(cat.slug, cat.label, items, selected.slug, serviceCategories) : items;
  const ratings = await getRatings(subItems.map(l => l.id));
  const publishHref = allServices
    ? selected ? `/publicar?categoria=${encodeURIComponent(selected.slug)}` : '/publicar'
    : `/publicar?categoria=${encodeURIComponent(cat.slug)}${isRentals && selected ? `&sub=${encodeURIComponent(selected.slug)}` : ''}`;
  const empty = (
    <div className="panel" style={{ marginTop: 8 }}>
      <h3>Todavía no hay negocios en {selected?.label || cat.label}</h3>
      <p>¿Conoces uno o tienes uno? Añade la ficha gratis.</p>
      <Link href={publishHref} className="cta" style={{ height: 48, fontSize: 15 }}>Publicar un negocio</Link>
    </div>
  );

  return (
    <>
      <TopBar title={cat.label} back="/explorar" />
      <section className={`section${groups.length ? ` ${styles.categorySection}` : ''}`}>
        {groups.length > 0 && (
          <SubcategoryRail selected={selected?.slug} items={[
            { slug: '', label: 'Todos', icon: '🧭', count: items.length, href: subcategoryHref(base, filters) },
            ...groups.map(item => ({ ...item, href: subcategoryHref(base, filters, item.slug) })),
          ]} />
        )}
        {subItems.length > 0 ? (
          <Results resultLabel={selected?.label} rentals={isRentals} list={subItems} ratings={ratings} sp={filters} base={base} keep={{ sub: selected?.slug }} />
        ) : empty}
      </section>
      <div style={{ height: 24 }} />
    </>
  );
}
