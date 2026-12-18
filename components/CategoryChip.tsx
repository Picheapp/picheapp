import Link from 'next/link';
import type { Category } from '@/lib/data';
import { Tx } from './I18n';
import CatIcon from './CatIcon';

export default function CategoryChip({ c }: { c: Category }) {
  return (
    <Link href={`/explorar/${c.slug}`} className="cat-chip">
      <span className="cat-icon" style={{ background: c.bg, color: c.fg }}>
        <CatIcon name={c.icon} size={28} />
      </span>
      <span className="cat-label"><Tx text={c.label}/></span>
    </Link>
  );
}
