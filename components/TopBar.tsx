import Link from 'next/link';
import { Tx,LanguageToggle } from './I18n';
import Icon from './Icon';

export default function TopBar({ title, back = '/', heading = true }: { title: string; back?: string; heading?: boolean }) {
  return (
    <header className="topbar">
      <Link href={back} className="icon-btn soft" aria-label="Volver">
        <Icon name="back" size={20} stroke={2.2} />
      </Link>
      {heading ? <h1><Tx text={title}/></h1> : <p className="topbar-title"><Tx text={title}/></p>}
      <LanguageToggle className="locale-mobile"/>
    </header>
  );
}
