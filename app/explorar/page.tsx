import { publicUrl } from '@/lib/public-sections';
import ExploreTabs from './ExploreTabs';
import { categories } from '@/lib/data';
import { getListingCategoryCounts } from '@/lib/db';

import { pageMeta } from '@/lib/seo';
export const metadata = pageMeta({ title: 'Explorar negocios y servicios en Puerto Rico — Pichea', description: 'Encuentra negocios y servicios en Puerto Rico, organizados por categoría.', path: '/explorar' });

export const revalidate = 120;

export default async function Explorar() {
  const counts = await getListingCategoryCounts();
  const sorted = [...categories].sort((a,b) => (counts[b.slug] || 0) - (counts[a.slug] || 0));
  return <ExploreTabs categories={sorted} />;
}
