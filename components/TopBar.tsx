import Link from 'next/link';
import Icon from './Icon';

export default function TopBar({ title, back = '/' }: { title: string; back?: string }) {
  return (
    <header className="topbar">
      <Link href={back} className="icon-btn soft" aria-label="Volver">
        <Icon name="back" size={20} stroke={2.2} />
      </Link>
      <h1>{title}</h1>
    </header>
  );
}
