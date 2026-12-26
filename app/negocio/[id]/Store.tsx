'use client';

import { useState } from 'react';
import { placeOrder } from '@/app/actions/pro';
import Icon from '@/components/Icon';
import styles from './profile.module.css';

type P = { id: string; name: string; price: number; stock: number | null; photo_url: string | null; description: string };

const fmt = (n: number) => `$${n.toFixed(2).replace(/\.00$/, '')}`;

export default function Store({ listingId, products, menu = false }: { listingId: string; products: P[]; menu?: boolean }) {
  const [qty, setQty] = useState<Record<string, number>>({});
  const [delivery, setDelivery] = useState('pickup');
  const total = products.reduce((n, p) => n + (qty[p.id] || 0) * Number(p.price), 0);
  const count = Object.values(qty).reduce((a, b) => a + b, 0);
  const set = (id: string, d: number, max: number | null) =>
    setQty((q) => ({ ...q, [id]: Math.max(0, Math.min(max ?? 50, (q[id] || 0) + d)) }));

  return (
    <section id="tienda" className={`${styles.block} ${styles.products}`} aria-labelledby="listing-products">
      <div className={styles.blockHead}>
        <span className={styles.blockIcon}><Icon name="bag" size={22} /></span>
        <div><h2 id="listing-products">{menu ? 'Menú' : 'Productos'}</h2><p>{menu ? 'Platos y precios' : 'Catálogo de este negocio'}</p></div>
      </div>
      <form action={placeOrder} className="store">
        <input type="hidden" name="listing_id" value={listingId} />
        <div className="store-grid">
          {products.map((p) => {
            const out = p.stock !== null && p.stock <= 0;
            return (
              <div key={p.id} className="store-item">
                {p.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.photo_url} alt={p.name} loading="lazy" />
                ) : (
                  <div className="store-ph">🛍️</div>
                )}
                <div className="store-body">
                  <b>{p.name}</b>
                  {p.description && <span className="sub">{p.description}</span>}
                  <div className="row between">
                    <span className="price">{fmt(Number(p.price))}</span>
                    {out ? (
                      <span className="sub">Agotado</span>
                    ) : (
                      <div className="qty">
                        <button type="button" onClick={() => set(p.id, -1, p.stock)} aria-label="Menos">
                          −
                        </button>
                        <span>{qty[p.id] || 0}</span>
                        <button type="button" onClick={() => set(p.id, 1, p.stock)} aria-label="Más">
                          +
                        </button>
                      </div>
                    )}
                  </div>
                  <input type="hidden" name={`qty_${p.id}`} value={qty[p.id] || 0} />
                </div>
              </div>
            );
          })}
        </div>
        {count > 0 && (
          <div className="panel form">
            <div className="row gap-8">
              <label className="chk">
                <input type="radio" name="delivery" value="pickup" checked={delivery === 'pickup'} onChange={() => setDelivery('pickup')} /> Recoger
              </label>
              <label className="chk">
                <input type="radio" name="delivery" value="delivery" checked={delivery === 'delivery'} onChange={() => setDelivery('delivery')} /> Entrega
              </label>
            </div>
            {delivery === 'delivery' && (
              <div className="field">
                <label htmlFor="address">Dirección</label>
                <input id="address" name="address" required maxLength={200} />
              </div>
            )}
            <div className="row gap-8">
              <div className="field" style={{ flex: 1 }}>
                <label htmlFor="o_phone">Teléfono</label>
                <input id="o_phone" name="phone" maxLength={30} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="o_note">Nota</label>
              <input id="o_note" name="note" maxLength={500} placeholder="Opcional" />
            </div>
            <button className="cta" type="submit" style={{ height: 50, fontSize: 15 }}>
              Pedir {count} · {fmt(total)}
            </button>
          </div>
        )}
      </form>
    </section>
  );
}
