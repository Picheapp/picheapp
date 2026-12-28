import OrderBoard from '@/components/panel/OrderBoard';
import SmartList from '@/components/panel/SmartList';
import Fold from '@/components/panel/Fold';
import Link from 'next/link';
import { ActBtn, Chip, DTabs, Empty, Kpis, Sec } from '@/components/Dash';
import { db, fdate, money, requireSession } from '@/lib/auth';
import { myListings } from '@/lib/panel';
import { orderStatus, productAction, saveProduct } from '@/app/actions/pro';
import { orderMode, storeOrdersHref } from '@/lib/restaurant-ops';
import PanelShell, { ListingSelect } from '../PanelShell';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Tienda — Pichea' };

type P = { id: string; listing_id: string; name: string; price: number; stock: number | null; photo_url: string | null; active: boolean };
type O = { id: string; code: string; listing_id: string; buyer_name: string | null; total: number; status: string; delivery: string; buyer_id: string | null; buyer_phone: string | null; paid: boolean; created_at: string; items: { qty: number }[] };

export default async function Tienda({ searchParams }: { searchParams: Promise<{ tab?: string; ok?: string; error?: string; negocio?: string; modo?: string; vista?: string }> }) {
  const sp = await searchParams;
  const sub = sp.tab === 'pedidos' ? 'pedidos' : 'productos';
  const se = await requireSession('/panel/tienda');
  const listings = await myListings(se);
  const current = listings.find(l => l.id === sp.negocio);
  const ids = current ? [current.id] : listings.map((l) => l.id);
  const allowedListings = current ? [current] : listings;
  const mode = orderMode(sp.modo);
  const board = sp.vista !== 'lista';
  const ordersHref = (m: typeof mode, lista = !board) => { const h = storeOrdersHref(current?.id, m); return lista ? `${h}${h.includes('?') ? '&' : '?'}vista=lista` : h; };
  const c = db();
  let products: P[] = [];
  let orders: O[] = [];
  if (c && ids.length) {
    let ordersQuery = c.from('orders').select('id,code,listing_id,buyer_name,total,status,delivery,created_at,items,buyer_id,buyer_phone,paid').in('listing_id', ids);
    if (sub === 'pedidos' && mode !== 'all') ordersQuery = ordersQuery.eq('delivery',mode);
    const [p, o] = await Promise.all([
      c.from('products').select('id,listing_id,name,price,stock,photo_url,active').in('listing_id', ids).order('created_at', { ascending: false }),
      ordersQuery.order('created_at', { ascending: false }).limit(200),
    ]);
    products = (p.data as P[]) || [];
    orders = (o.data as O[]) || [];
  }
  const name = (id: string) => listings.find((l) => l.id === id)?.name || '';
  const open = orders.filter((o) => ['pending', 'confirmed', 'ready'].includes(o.status));
  const sales = orders.filter((o) => o.status !== 'cancelled').reduce((n, o) => n + Number(o.total), 0);

  const productsHref = current ? `/panel/tienda?negocio=${encodeURIComponent(current.id)}` : '/panel/tienda';
  return (
    <PanelShell se={se} tab="tienda" subtitle="Vende productos desde tu perfil" ok={sp.ok ? 'Guardado.' : null} error={sp.error ? 'Revisa el nombre y el precio.' : null} empty={!listings.length}>
      <Sec>
        <Kpis
          items={[
            { label: 'Productos', value: products.filter((p) => p.active).length },
            { label: 'Pedidos abiertos', value: open.length, color: open.length ? '#F52235' : undefined },
            { label: 'Ventas', value: money(sales) },
            { label: 'Agotados', value: products.filter((p) => p.active && p.stock === 0).length },
          ]}
        />
      </Sec>
      <DTabs
        base="/panel/tienda"
        sub
        tab={sub}
        tabs={[
          { key: 'productos', label: 'Productos', href: productsHref },
          { key: 'pedidos', label: 'Pedidos', href: storeOrdersHref(current?.id), badge: open.length },
        ]}
      />
      {sub === 'productos' ? (
        <>
          <Fold label="Añadir producto" hint="Nombre, precio, inventario y foto" open={!products.length || Boolean(sp.error)}>
            <form action={saveProduct} className="form panel">
              <ListingSelect listings={allowedListings} />
              <div className="field">
                <label htmlFor="pname">Nombre</label>
                <input id="pname" name="name" required maxLength={100} placeholder="Camiseta Pichea" />
              </div>
              <div className="row gap-8">
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="price">Precio ($)</label>
                  <input id="price" name="price" inputMode="decimal" required />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="stock">Inventario</label>
                  <input id="stock" name="stock" type="number" min={0} placeholder="Ilimitado" />
                </div>
              </div>
              <div className="field">
                <label htmlFor="pdesc">Descripción</label>
                <input id="pdesc" name="description" maxLength={1000} />
              </div>
              <div className="field">
                <label htmlFor="foto">Foto</label>
                <input id="foto" name="foto" type="file" accept="image/*" />
              </div>
              <button className="cta" type="submit">
                Guardar producto
              </button>
            </form>
          </Fold>
          <Sec title="Tus productos" last>
            {products.length === 0 ? (
              <Empty>Aún no tienes productos. Aparecen en tu perfil con botón de pedir.</Empty>
            ) : (
              <SmartList className="dlist">
                {products.map((p) => (
                  <div key={p.id} className="drow">
                    {p.photo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.photo_url} alt="" width={48} height={48} style={{ borderRadius: 10, objectFit: 'cover' }} />
                    ) : (
                      <span className="zp-avatar" aria-hidden="true">{p.name.slice(0, 1).toUpperCase()}</span>
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <b>{p.name}</b> <Chip status={!p.active ? 'cancelled' : p.stock === 0 ? 'rejected' : 'active'} label={!p.active ? 'Oculto' : p.stock === 0 ? 'Agotado' : 'A la venta'} />
                      <div className="sub">
                        {money(p.price)} · {p.stock === null ? 'sin límite' : `${p.stock} en inventario`} · {name(p.listing_id)}
                      </div>
                    </div>
                    <ActBtn action={productAction} fields={{ id: p.id, action: 'toggle' }} label={p.active ? 'Ocultar' : 'Mostrar'} kind="ghost" />
                    <ActBtn action={productAction} fields={{ id: p.id, action: 'delete' }} label="Borrar" kind="danger" />
                  </div>
                ))}
              </SmartList>
            )}
          </Sec>
        </>
      ) : (
        <Sec title={current ? `Pedidos · ${current.name}` : 'Pedidos'} last>
          <div className="zp-tools">
            <nav className="zp-seg" aria-label="Vista">
              <Link href={ordersHref(mode, false)} scroll={false} aria-current={board ? 'page' : undefined}>Tablero</Link>
              <Link href={ordersHref(mode, true)} scroll={false} aria-current={board ? undefined : 'page'}>Lista</Link>
            </nav>
            <nav className="zp-seg" aria-label="Modalidad de entrega">
              {([['all','Todos'],['pickup','Recoger'],['delivery','Entrega propia']] as const).map(([value,label]) =>
                <Link key={value} href={ordersHref(value)} scroll={false} aria-current={mode===value?'page':undefined}>{label}</Link>
              )}
            </nav>
          </div>
          {mode === 'delivery' && <p className="sub">El negocio coordina la entrega. Este panel no solicita repartidores externos.</p>}
          {orders.length === 0 ? (
            <Empty>No hay pedidos todavía.</Empty>
          ) : board ? (
            <OrderBoard key={`${current?.id}-${mode}`} cards={orders.filter((o) => o.status !== 'cancelled').map((o) => {
              const qty = o.items.reduce((n, x) => n + x.qty, 0);
              const phone = (o.buyer_phone || '').replace(/[^0-9+]/g, '');
              return {
                id: o.id, name: o.buyer_name || o.code, stage: o.status, value: Number(o.total), href: `/pedido/${o.code}`,
                detail: `${o.code} · ${qty} art. · ${o.delivery === 'delivery' ? 'Entrega' : 'Recoger'} · ${fdate(o.created_at, { day: 'numeric', month: 'short' })}`,
                badge: o.paid ? 'Pagado' : 'Sin pagar', tone: o.paid ? 'ok' as const : 'warn' as const, paid: o.paid,
                notifies: Boolean(o.buyer_id && o.buyer_id !== se.user.id),
                links: [...(phone ? [{ label: 'Llamar', href: `tel:${phone}` }] : []), { label: 'Factura', href: `/factura/${o.code}` }],
              };
            })} />
          ) : (
            <SmartList className="dlist">
              {orders.map((o) => (
                <div key={o.id} className="drow">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <Link href={`/pedido/${o.code}`}>
                      <b>{o.code}</b>
                    </Link>{' '}
                    <Chip status={o.status} />
                    <div className="sub">
                      {o.buyer_name} · {o.items.reduce((n, x) => n + x.qty, 0)} art. · {money(o.total)} · {o.delivery === 'delivery' ? 'Entrega' : 'Recoger'} · {fdate(o.created_at)}
                    </div>
                  </div>
                  {o.status === 'pending' && <ActBtn action={orderStatus} fields={{ id: o.id, status: 'confirmed' }} label="Confirmar" kind="green" />}
                  {o.status === 'confirmed' && <ActBtn action={orderStatus} fields={{ id: o.id, status: 'ready' }} label="Listo" kind="green" />}
                  {o.status === 'ready' && <ActBtn action={orderStatus} fields={{ id: o.id, status: 'delivered' }} label="Entregado" />}
                  <Link href={`/factura/${o.code}`} className="btn-s ghost">
                    Factura
                  </Link>
                </div>
              ))}
            </SmartList>
          )}
        </Sec>
      )}
    </PanelShell>
  );
}
