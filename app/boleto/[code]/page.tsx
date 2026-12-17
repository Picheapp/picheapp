import PrintPass from '@/components/PrintPass';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { Chip } from '@/components/Dash';
import { db, ftime, money, requireSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mi boleto — Pichea' };

export default async function Boleto({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const se = await requireSession(`/boleto/${code}`);
  const c = db();
  if (!c) notFound();
  const { data: t } = await c.from('tickets').select('*,events(title,venue,town,starts_at,owner_id)').eq('code', code.toUpperCase()).maybeSingle();
  const ev = (t as unknown as { events: { title: string; venue: string; town: string; starts_at: string; owner_id: string } | null } | null)?.events;
  if (!t || (t.user_id !== se.user.id && ev?.owner_id !== se.user.id && !se.isAdmin)) notFound();
  const qr = `https://api.qrserver.com/v1/create-qr-code/?size=440x440&margin=8&data=${encodeURIComponent(`PICHEA:${t.code}`)}`;
  return (
    <>
      <TopBar title="Mi boleto" back="/perfil?tab=boletos" />
      <section className="section" style={{ paddingBottom: 28 }}>
        <div className="ticket">
          <span className="kind">Pichea Tickets</span>
          <h2 style={{ margin: 0, fontSize: 20 }}>{ev?.title}</h2>
          <span className="meta" style={{ textTransform: 'capitalize' }}>
            {ev ? ftime(ev.starts_at) : ''} · {ev?.venue}
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt={`Código QR ${t.code}`} />
          <span className="code">{t.code}</span>
          <div className="row gap-8">
            <Chip status={t.status} />
            <span className="sub">
              {t.qty} boleto(s){Number(t.amount) > 0 ? ` · ${money(t.amount)}` : ''}
            </span>
          </div>
          {t.status === 'reserved' && <p className="sub">Pago pendiente: paga en la entrada.</p>}
        </div>
        <PrintPass />
      </section>
    </>
  );
}
