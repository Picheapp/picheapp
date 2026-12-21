import { publicUrl } from '@/lib/public-sections';
import ExploreTabs from './ExploreTabs';
import { categories } from '@/lib/data';

export const metadata = { title: 'Explorar negocios y servicios en Puerto Rico — Pichea', description: 'Encuentra negocios y servicios en Puerto Rico, organizados por categoría.', alternates: { canonical: publicUrl('/explorar') } };

export default function Explorar() {
  return <ExploreTabs categories={categories} />;
}
