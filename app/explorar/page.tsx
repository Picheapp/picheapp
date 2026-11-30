import ExploreTabs from './ExploreTabs';
import { categories } from '@/lib/data';

export const metadata = { title: 'Explorar — Pichea' };

export default function Explorar() {
  return <ExploreTabs categories={categories} />;
}
