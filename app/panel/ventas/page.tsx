import SmartList from '@/components/panel/SmartList';
import Link from 'next/link';
import { Bars, Empty, Kpis, Sec } from '@/components/Dash';
import { db, fdate, money, requireSession } from '@/lib/auth';
import { myListings } from '@/lib/panel';
import PanelShell from '../PanelShell';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ventas — Pichea' };

type Sale = { date: string; source: string; label: string; amount: number; href: string };
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export default async function Ventas() {
  const se = await requireSession('/panel/ventas');
  const listings = await myListings(se);
  const ids = listings.map((l) => l.id);
  const c = db();
  const sales: Sale[] = [];
  if (c && ids.length) {
    const since = new Date(Date.now() - 365 * 864e5).toISOString();
    const [b, o, inv, ev] = await Promise.all([
      c.from('bookings').select('created_at,amount,code,status').in('listing_id', ids).eq('status', 'confirmed').gte('created_at', since),
      c.from('orders').select('created_at,total,code,status').in('listing_id', ids).neq('status', 'cancelled').gte('created_at', since),
      c.from('invoices').select('paid_at,total,code,number,client_name').in('listing_id', ids).eq('status', 'paid').gte('paid_at', since),
      c.from('events').select('id,title').eq('owner_id', se.user.id),
    ]);
    for (const x of (b.data as { created_at: string; amount: number | null; code: string }[]) || []) if (x.amount) sales.push({ date: x.created_at, source: 'Reservas', label: `Reserva ${x.code}`, amount: Number(x.amount), href: `/reserva/${x.code}` });
    for (const x of (o.data as { created_at: string; total: number; code: string }[]) || []) sales.push({ date: x.created_at, source: 'Tienda', label: `Pedido ${x.code}`, amount: Number(x.total), href: `/pedido/${x.code}` });
    for (const x of (inv.data as { paid_at: string; total: number; code: string; number: number; client_name: string }[]) || []) sales.push({ date: x.paid_at, source: 'Facturas', label: `Factura #${x.number} · ${x.client_name}`, amount: Number(x.total), href: `/factura/${x.code}` });
    const evs = (ev.data as { id: string; title: string }[]) || [];
    if (evs.length) {
      const { data: tk } = await c.from('tickets').select('created_at,amount,code,event_id,status').in('event_id', evs.map((e) => e.id)).eq('status', 'paid').gte('created_at', since);
      for (const x of (tk as { created_at: string; amount: number; code: string; event_id: string }[]) || [])
        if (Number(x.amount) > 0) sales.push({ date: x.created_at, source: 'Boletos', label: `${evs.find((e) => e.id === x.event_id)?.title || 'Evento'} · ${x.code}`, amount: Number(x.amount), href: `/boleto/${x.code}` });
    }
  }
  sales.sort((a, b) => b.date.localeCompare(a.date));
  const now = new Date();
  const ym = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;
  const thisM = sales.filter((s) => ym(new Date(s.date)) === ym(now)).reduce((n, s) => n + s.amount, 0);
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastM = sales.filter((s) => ym(new Date(s.date)) === ym(prev)).reduce((n, s) => n + s.amount, 0);
  const total = sales.reduce((n, s) => n + s.amount, 0);
  const months = Array.from({ length: 6 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - 5 + i, 1));
  const bySrc: Record<string, number> = {};
  for (const s of sales) bySrc[s.source] = (bySrc[s.source] || 0) + s.amount;
  const csv = 'data:text/csv;charset=utf-8,' + encodeURIComponent(['fecha,fuente,detalle,monto', ...sales.map((s) => `${s.date.slice(0, 10)},${s.source},"${s.label.replace(/"/g, "'")}",${s.amount.toFixed(2)}`)].join('\n'));

  return (
    <PanelShell se={se} tab="ventas" subtitle="Todo lo que vendes en Pichea, en un solo sitio" empty={!listings.length}>
      <Sec>
        <Kpis
          items={[
            { label: 'Este mes', value: money(thisM), color: '#1E6B3E', hint: lastM ? `${thisM >= lastM ? '▲' : '▼'} vs ${money(lastM)} el mes pasado` : undefined },
            { label: 'Últimos 12 meses', value: money(total) },
            { label: 'Ventas', value: sales.length },
          ]}
        />
      </Sec>
      <Sec title="Últimos 6 meses">
        <Bars data={months.map((m) => ({ label: MES[m.getMonth()], value: Math.round(sales.filter((s) => ym(new Date(s.date)) === ym(m)).reduce((n, s) => n + s.amount, 0)) }))} />
      </Sec>
      {Object.keys(bySrc).length > 0 && (
        <Sec title="Por tipo">
          <Bars data={Object.entries(bySrc).map(([label, value]) => ({ label, value: Math.round(value) }))} />
        </Sec>
      )}
      <Sec title="Movimientos" right={sales.length ? <a href={csv} download="ventas-pichea.csv" className="btn-s ghost">Descargar CSV</a> : undefined} last>
        {sales.length === 0 ? (
          <Empty cta={{ href: '/panel/facturas', label: 'Crear una factura' }}>Aún no hay ventas. Las reservas confirmadas, pedidos, boletos pagados y facturas pagadas salen aquí.</Empty>
        ) : (
          <SmartList className="dlist">
            {sales.slice(0, 300).map((s, i) => (
              <Link key={i} href={s.href} className="drow">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b>{s.label}</b>
                  <div className="sub">
                    {s.source} · {fdate(s.date)}
                  </div>
                </div>
                <b>{money(s.amount)}</b>
              </Link>
            ))}
          </SmartList>
        )}
      </Sec>
    </PanelShell>
  );
}
