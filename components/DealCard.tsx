import Link from 'next/link';
import { money } from '@/lib/auth';
import { left, savePct, type Deal } from '@/lib/deals';
import './stats.css';

function endsLabel(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  const h = Math.floor(ms / 3600e3);
  if (h < 1) return 'Termina en minutos';
  if (h < 48) return `Termina en ${h} h`;
  return `Hasta ${new Date(iso).toLocaleDateString('es-PR', { day: 'numeric', month: 'short', timeZone: 'America/Puerto_Rico' })}`;
}

export default function DealCard({ d, showBiz = true }: { d: Deal; showBiz?: boolean }) {
  const pct = savePct(d);
  const rest = left(d);
  const img = d.photo_url || d.listings?.photo_url;
  return (
    <Link href={`/ofertas/${d.id}`} className="deal-card">
      <div className="deal-ph" style={{ backgroundImage: img ? `url(${img})` : undefined }}>
        {pct ? <span className="deal-off">-{pct}%</span> : null}
      </div>
      <div className="deal-bd">
        {showBiz && d.listings?.name && <span className="deal-biz">{d.listings.name}</span>}
        <b>{d.title}</b>
        <span className="deal-price">
          {money(d.price)}
          {d.value ? <s>{money(d.value)}</s> : null}
        </span>
        <span className="deal-meta">
          {endsLabel(d.ends_at)}
          {rest !== null ? ` · quedan ${rest}` : ''}
        </span>
      </div>
    </Link>
  );
}
