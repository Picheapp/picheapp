import { notFound } from 'next/navigation';
import { db, fdate, money, requireSession } from '@/lib/auth';
import { canManage } from '@/lib/team';
import PrintButton from './PrintButton';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Factura — Pichea', robots: { index: false } };

type Item = { name: string; price: number; qty: number };

/** Factura imprimible (o "Guardar como PDF") para pedidos, reservas y boletos. */
export default async function Factura({ params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = await params;
  const code = raw.toUpperCase();
  const c = db();
  if (!c) notFound();

  // Facturas del creador de facturas: se abren con el enlace (código secreto), sin cuenta.
  if (code.startsWith('F')) {
    const { data: f } = await c.from('invoices').select('*,listings(name,address,phone,photo_url)').eq('code', code).maybeSingle();
    if (!f || f.status === 'draft') notFound();
    const L = (f as unknown as { listings: { name: string; address: string; phone: string | null; photo_url: string | null } | null }).listings;
    const its = (f.items as Item[]) || [];
    return (
      <main className="invoice">
        <header className="row between" style={{ alignItems: 'flex-start' }}>
          <div className="row gap-12">
            {L?.photo_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={L.photo_url} alt="" width={56} height={56} style={{ borderRadius: 12, objectFit: 'cover' }} />
            )}
            <div>
              <b style={{ fontSize: 22 }}>{L?.name}</b>
              <div className="sub">{L?.address}</div>
              {L?.phone && <div className="sub">{L.phone}</div>}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <b>FACTURA #{f.number as number}</b>
            <div className="sub">{fdate(f.created_at as string, { day: 'numeric', month: 'long', year: 'numeric' })}</div>
            {f.due && <div className="sub">Vence: {fdate(f.due as string, { day: 'numeric', month: 'long', year: 'numeric' })}</div>}
            <div style={{ marginTop: 6, fontWeight: 800, color: f.status === 'paid' ? '#1E6B3E' : f.status === 'void' ? '#a11' : '#F52235' }}>
              {f.status === 'paid' ? 'PAGADA' : f.status === 'void' ? 'ANULADA' : 'PENDIENTE DE PAGO'}
            </div>
          </div>
        </header>
        <p className="sub">
          Para: <b>{f.client_name as string}</b>
          {f.client_email ? ` · ${f.client_email}` : ''}
          {f.client_phone ? ` · ${f.client_phone}` : ''}
        </p>
        <table>
          <thead>
            <tr>
              <th>Descripción</th>
              <th>Cant.</th>
              <th>Precio</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {its.map((it, i) => (
              <tr key={i}>
                <td>{it.name}</td>
                <td>{it.qty}</td>
                <td>{money(it.price)}</td>
                <td>{money(it.price * it.qty)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3} style={{ fontWeight: 600, fontSize: 14 }}>Subtotal</td>
              <td style={{ fontWeight: 600, fontSize: 14 }}>{money(f.subtotal as number)}</td>
            </tr>
            {Number(f.tax) > 0 && (
              <tr>
                <td colSpan={3} style={{ fontWeight: 600, fontSize: 14 }}>IVU ({Number(f.tax_pct)}%)</td>
                <td style={{ fontWeight: 600, fontSize: 14 }}>{money(f.tax as number)}</td>
              </tr>
            )}
            <tr>
              <td colSpan={3}>Total</td>
              <td>{money(f.total as number)}</td>
            </tr>
          </tfoot>
        </table>
        {f.notes && <p style={{ whiteSpace: 'pre-wrap' }}>{f.notes as string}</p>}
        <p className="sub">Factura creada con Pichea · picheapp.com</p>
        <PrintButton />
      </main>
    );
  }

  const se = await requireSession(`/factura/${code}`);

  let seller = '';
  let sellerAddr = '';
  let buyer = '';
  let date = '';
  let items: Item[] = [];
  let total = 0;
  let paid = false;

  if (code.startsWith('O')) {
    const { data: o } = await c.from('orders').select('*,listings(name,address)').eq('code', code).maybeSingle();
    if (!o || (o.buyer_id !== se.user.id && !(await canManage(o.listing_id as string, se)))) notFound();
    const l = (o as unknown as { listings: { name: string; address: string } | null }).listings;
    seller = l?.name || '';
    sellerAddr = l?.address || '';
    buyer = `${o.buyer_name || ''} ${o.buyer_email ? `· ${o.buyer_email}` : ''}`;
    date = o.created_at as string;
    items = (o.items as Item[]) || [];
    total = Number(o.total);
    paid = Boolean(o.paid);
  } else {
    const { data: b } = await c.from('bookings').select('*,listings(name,address)').eq('code', code).maybeSingle();
    if (!b || (b.user_id !== se.user.id && !(await canManage(b.listing_id as string, se)))) notFound();
    const l = (b as unknown as { listings: { name: string; address: string } | null }).listings;
    seller = l?.name || '';
    sellerAddr = l?.address || '';
    buyer = (b.user_email as string) || '';
    date = b.created_at as string;
    const amt = Number(b.amount || 0);
    items = [{ name: `Reserva ${b.date}${b.time ? ` ${b.time}` : ''}${b.resource_name ? ` · ${b.resource_name}` : ''}`, price: amt + Number(b.discount || 0), qty: 1 }];
    for (const x of (b.extras as { name: string; price: number }[] | null) || []) items.push({ name: x.name, price: 0, qty: 1 });
    if (b.discount) items.push({ name: `Cupón ${b.coupon}`, price: -Number(b.discount), qty: 1 });
    total = amt;
    paid = b.status === 'confirmed';
  }

  return (
    <main className="invoice">
      <header className="row between">
        <div>
          <b style={{ fontSize: 22 }}>{seller}</b>
          <div className="sub">{sellerAddr}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <b>FACTURA</b>
          <div className="sub">#{code}</div>
          <div className="sub">{fdate(date, { day: 'numeric', month: 'long', year: 'numeric' })}</div>
        </div>
      </header>
      <p className="sub">Cliente: {buyer}</p>
      <table>
        <thead>
          <tr>
            <th>Descripción</th>
            <th>Cant.</th>
            <th>Precio</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {items.map((it, i) => (
            <tr key={i}>
              <td>{it.name}</td>
              <td>{it.qty}</td>
              <td>{money(it.price)}</td>
              <td>{money(it.price * it.qty)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3}>Total</td>
            <td>{money(total)}</td>
          </tr>
        </tfoot>
      </table>
      <p className="sub">{paid ? 'Estado: pagado / confirmado' : 'Estado: pendiente de pago'} · Emitida en Pichea (pichea-app.vercel.app)</p>
      <PrintButton />
    </main>
  );
}
