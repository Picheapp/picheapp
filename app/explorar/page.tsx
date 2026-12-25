import { publicUrl } from '@/lib/public-sections';
import ExploreTabs from './ExploreTabs';
import { categories } from '@/lib/data';
import { getListingCategoryCounts } from '@/lib/db';

export const metadata = { title: 'Explorar negocios y servicios en Puerto Rico — Pichea', description: 'Encuentra negocios y servicios en Puerto Rico, organizados por categoría.', alternates: { canonical: publicUrl('/explorar') } };

export const revalidate = 120;

export default async function Explorar() {
  const counts = await getListingCategoryCounts();
  const sorted = [...categories].sort((a,b) => (counts[b.slug] || 0) - (counts[a.slug] || 0));
  return <ExploreTabs categories={sorted} />;
}
