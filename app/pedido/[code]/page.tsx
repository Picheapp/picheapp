import Link from 'next/link';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { ActBtn, Chip, Notice } from '@/components/Dash';
import { db, fdate, money, requireSession } from '@/lib/auth';
import { canManage } from '@/lib/team';
import { orderStatus } from '@/app/actions/pro';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mi pedido — Pichea' };

export type OrderItem = { id: string; name: string; price: number; qty: number };

export default async function Pedido({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ nuevo?: string }> }) {
  const { code } = await params;
  const sp = await searchParams;
  const se = await requireSession(`/pedido/${code}`);
  const c = db();
  if (!c) notFound();
  const { data: o } = await c.from('orders').select('*,listings(name,address)').eq('code', code.toUpperCase()).maybeSingle();
  if (!o) notFound();
  const manager = await canManage(o.listing_id as string, se);
  if (o.buyer_id !== se.user.id && !manager) notFound();
  const l = (o as unknown as { listings: { name: string; address: string } | null }).listings;
  const items = (o.items as OrderItem[]) || [];
  return (
    <>
      <TopBar title="Pedido" back={manager ? '/panel/tienda?tab=pedidos' : '/perfil'} />
      {sp.nuevo && <Notice>¡Pedido enviado! El negocio lo confirma pronto.</Notice>}
      <section className="section" style={{ paddingBottom: 28 }}>
        <div className="row between">
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{o.code}</h1>
          <Chip status={o.status as string} />
        </div>
        <span className="meta">
          {l?.name} · {fdate(o.created_at as string)} · {o.delivery === 'delivery' ? `Entrega: ${o.address}` : 'Recoger en el negocio'}
        </span>
        <div className="panel">
          {items.map((it) => (
            <div key={it.id} className="row between">
              <span>
                {it.qty} × {it.name}
              </span>
              <b>{money(it.qty * it.price)}</b>
            </div>
          ))}
          <div className="row between" style={{ borderTop: '1px solid var(--line, #e5e5e5)', paddingTop: 8 }}>
            <b>Total</b>
            <b className="price">{money(o.total as number)}</b>
          </div>
          <span className="sub">{o.paid ? 'Pagado' : 'Pago pendiente (en el negocio o al recibir)'}</span>
        </div>
        {o.note && <div className="info">Nota: {o.note as string}</div>}
        <div className="row gap-8" style={{ flexWrap: 'wrap' }}>
          <Link href={`/factura/${o.code}`} className="btn-s">
            Ver factura
          </Link>
          {manager && o.status === 'pending' && <ActBtn action={orderStatus} fields={{ id: o.id as string, status: 'confirmed' }} label="Confirmar" kind="green" />}
          {manager && o.status === 'confirmed' && <ActBtn action={orderStatus} fields={{ id: o.id as string, status: 'ready' }} label="Listo" kind="green" />}
          {manager && ['confirmed', 'ready'].includes(o.status as string) && <ActBtn action={orderStatus} fields={{ id: o.id as string, status: 'delivered' }} label="Entregado" />}
          {o.status === 'pending' && <ActBtn action={orderStatus} fields={{ id: o.id as string, status: 'cancelled' }} label="Cancelar" kind="red" />}
        </div>
      </section>
    </>
  );
}
