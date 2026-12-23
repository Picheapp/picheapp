'use client';
import { useState } from 'react';
import { placeOrder } from '@/app/actions/commerce';
import { money, kinds, quote, cents, type Cart, type Location } from '@/lib/commerce';
import css from '@/components/commerce.module.css';
export default function Basket({
  loc,
  slug,
  cartId,
  canPay,
  test,
  table,
}: {
  loc: Location;
  slug: string;
  cartId: string;
  canPay: boolean;
  test: boolean;
  table: string;
}) {
  const [cart, set] = useState<Cart>({}),
    [tip, setTip] = useState(''),
    [mode, choose] = useState(table && loc.modes.includes('Mesa') ? 'Mesa' : loc.modes[0]),
    [busy, lock] = useState(false);
  const update = (id: string, qty: number, extras: number[]) => {
    const a = { ...cart };
    if (qty) a[id] = { qty, extras };
    else delete a[id];
    set(a);
  };
  let bill;
  try {
    bill = quote(loc, cart, cents(tip || '0'));
  } catch {}
  return (
    <>
      {kinds.map((k) => {
        const items = loc.catalog.filter((x) => x.kind === k);
        return (
          !!items.length && (
            <section key={k}>
              <h2>{k}</h2>
              <div className={css.grid}>
                {items.map((i) => {
                  const { qty = 0, extras = [] } = cart[i.id] || {};
                  return (
                    <article key={i.id}>
                      {i.photo && <img src={i.photo} alt="" loading="lazy" />}
                      <small>{i.category}</small>
                      <h3>{i.name}</h3>
                      <p>{i.description}</p>
                      {i.extras.map((e, n) => (
                        <label key={n}>
                          <input
                            type="checkbox"
                            disabled={!canPay || i.stock === 0}
                            checked={extras.includes(n)}
                            onChange={(ev) =>
                              update(
                                i.id,
                                qty || 1,
                                ev.target.checked ? [...extras, n] : extras.filter((x) => x !== n),
                              )
                            }
                          />
                          {e.name} +{money(e.price)}
                        </label>
                      ))}
                      <div className={css.row}>
                        <strong>{money(i.price)}</strong>
                        {i.stock === 0 ? (
                          <span>Agotado</span>
                        ) : (
                          canPay && (
                            <div>
                              {qty > 0 && (
                                <>
                                  <button
                                    aria-label={'Quitar ' + i.name}
                                    onClick={() => update(i.id, qty - 1, extras)}
                                  >
                                    −
                                  </button>{' '}
                                  {qty}{' '}
                                </>
                              )}
                              <button
                                disabled={qty >= Math.min(50, i.stock ?? 50)}
                                aria-label={'Añadir ' + i.name}
                                onClick={() => update(i.id, qty + 1, extras)}
                              >
                                {qty ? '+' : 'Añadir'}
                              </button>
                            </div>
                          )
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )
        );
      })}
      {!canPay && !!loc.catalog.length && (
        <p>Consulta disponibilidad directamente con el negocio. Pagos en línea desactivados.</p>
      )}
      {canPay && !!Object.keys(cart).length && (
        <>
          <a href="#orden" className={css.float}>
            Ver orden · {bill ? money(bill.total) : 'Revisar'}
          </a>
          <form id="orden" action={placeOrder} onSubmit={() => lock(true)}>
            <h2>Tu orden · {loc.name}</h2>
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="local" value={loc.id} />
            <input type="hidden" name="cartId" value={cartId} />
            <input type="hidden" name="revision" value={loc.revision} />
            <input type="hidden" name="cart" value={JSON.stringify(cart)} />
            {bill?.lines.map((x) => (
              <div className={css.row} key={x.id}>
                <span>
                  {x.qty} × {x.name} {x.extras.map((e) => e.name).join(', ')}
                </span>
                <b>{money(x.amount)}</b>
              </div>
            ))}
            <div className={css.grid}>
              <label>
                Nombre
                <input name="customer" autoComplete="name" required />
              </label>
              <label>
                Teléfono
                <input name="phone" type="tel" autoComplete="tel" required minLength={7} />
              </label>
              <label>
                Modalidad
                <select name="mode" value={mode} onChange={(e) => choose(e.target.value)}>
                  {loc.modes.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
              {['Entrega', 'Mesa'].includes(mode) && (
                <label>
                  {mode === 'Mesa' ? 'Número de mesa' : 'Dirección de entrega'}
                  <input key={mode} name="where" defaultValue={mode === 'Mesa' ? table : ''} required />
                </label>
              )}
              <label>
                Horario solicitado (sujeto a confirmación)
                <input name="when" type="datetime-local" />
              </label>
              <label>
                Propina opcional ($)
                <input
                  type="number"
                  min="0"
                  step=".01"
                  name="tip"
                  value={tip}
                  onChange={(e) => setTip(e.target.value)}
                />
              </label>
            </div>
            <label>
              Instrucciones
              <textarea name="note" maxLength={450} />
            </label>
            {bill ? (
              <p>
                Subtotal {money(bill.subtotal)} · IVU {money(bill.tax)} · Propina {money(bill.tip)}
              </p>
            ) : (
              <p>Revisa las cantidades y la propina.</p>
            )}
            <button disabled={!bill || busy}>
              {busy
                ? 'Abriendo Stripe…'
                : (test ? 'Simular pago' : 'Pagar con Stripe') + ' ' + (bill ? money(bill.total) : '')}
            </button>
          </form>
        </>
      )}
    </>
  );
}
