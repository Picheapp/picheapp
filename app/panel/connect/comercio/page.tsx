import QRCode from 'qrcode';
import { siteUrl } from '@/lib/stripe';
import { notFound } from 'next/navigation';
import { editShop } from '@/app/actions/commerce';
import { manage, accountReady, live, panel, type Branch, type Order } from '@/lib/commerce-server';
import { stages, kinds, modes, money, type Item } from '@/lib/commerce';
import css from '@/components/commerce.module.css';
import Refresh from './Refresh';
export const dynamic = 'force-dynamic';
function Field({
  name,
  label,
  val = '',
  type = 'text',
  required = false,
}: {
  name: string;
  label: string;
  val?: string | number;
  type?: string;
  required?: boolean;
}) {
  return (
    <label>
      {label}
      <input
        name={name}
        type={type}
        required={required}
        defaultValue={val}
        min={type === 'number' ? 0 : undefined}
        step={type === 'number' ? '.01' : undefined}
      />
    </label>
  );
}
export default async function Commerce({
  searchParams,
}: {
  searchParams: Promise<{ listing?: string; local?: string; error?: string; view?: string; mesa?: string }>;
}) {
  const sp = await searchParams,
    listing = sp.listing;
  if (!listing) notFound();
  const { a, owner, ownerId, site, locations, c } = await manage(listing);
  const loc = locations.find((l) => l.id === sp.local) || locations[0],
    base = panel + '?listing=' + encodeURIComponent(listing),
    url = base + '&local=' + (loc?.id || '');
  const { data: bank } = owner
    ? await c.from('cc_merchants').select('account').eq('owner_id', ownerId).eq('live', live()).maybeSingle()
    : { data: null };
  const table = typeof sp.mesa === 'string' ? sp.mesa.slice(0, 40) : '';
  const qr =
    loc && site?.published && loc.active
      ? await QRCode.toDataURL(
          siteUrl() +
            '/web/' +
            a.public_slug +
            '?local=' +
            loc.id +
            (table ? '&mesa=' + encodeURIComponent(table) : ''),
          { width: 600, margin: 3 },
        )
      : null;
  const queue = loc
    ? await c
        .from('cc_orders')
        .select('*')
        .eq('owner_id', ownerId)
        .eq('location', loc.id)
        .eq('live', live())
        .in('state', Object.keys(stages))
        .order('created_at', { ascending: false })
        .limit(100)
    : null;
  const orders = (queue?.data || []) as Order[];
  const backlog = loc
    ? await c
        .from('cc_orders')
        .select('*')
        .eq('owner_id', ownerId)
        .eq('location', loc.id)
        .eq('live', live())
        .in('state', ['received', 'accepted', 'preparing', 'ready'])
        .order('created_at')
        .limit(500)
    : null;
  const pending = (backlog?.data || []) as Order[];
  const active = sp.view === 'cocina';
  function scope(op: string, l?: Branch) {
    return (
      <>
        <input type="hidden" name="op" value={op} />
        <input type="hidden" name="listing" value={listing} />
        <input type="hidden" name="local" value={l?.id || ''} />
        <input type="hidden" name="revision" value={l?.edit_token || ''} />
      </>
    );
  }
  function branch(l?: Branch) {
    return (
      <details key={l?.id || 'new'}>
        <summary>{l ? 'Ajustes de ' + l.name : '+ Añadir local'}</summary>
        <form action={editShop}>
          {scope('location', l)}
          <Field name="name" label="Nombre del local" val={l?.name} required />
          <Field name="address" label="Dirección o zona" val={l?.address} required />
          <Field name="hours" label="Horario" val={l?.hours} />
          <Field name="tax" label="IVU aplicable (%)" type="number" val={(l?.tax || 0) / 100} required />
          <Field
            name="staff"
            label="Miembros del equipo autorizados (correos separados por coma)"
            val={l?.staff.join(', ')}
          />
          {!l && locations.length > 0 && (
            <label>
              Duplicar catálogo (inventario limitado comienza en cero)
              <select name="copy">
                <option value="">Empezar vacío</option>
                {locations.map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className={css.row}>
            {modes.map((m) => (
              <label key={m}>
                <input
                  name="mode"
                  type="checkbox"
                  value={m}
                  defaultChecked={l ? l.modes.includes(m) : m === 'Recogido'}
                />
                {m}
              </label>
            ))}
          </div>
          <label>
            <input type="checkbox" name="active" defaultChecked={l?.active ?? true} />
            Visible en el website
          </label>
          <button>Guardar local</button>
        </form>
      </details>
    );
  }
  function item(i?: Item) {
    return (
      <details key={i?.id || 'add'}>
        <summary>
          {i
            ? i.kind +
              ' · ' +
              i.name +
              ' · ' +
              money(i.price) +
              (i.active ? '' : ' · Oculto') +
              (i.stock === null ? '' : ' · ' + i.stock + ' disponibles')
            : '+ Añadir producto, plato o servicio'}
        </summary>
        <form action={editShop}>
          {scope('item', loc)}
          <input name="item" type="hidden" value={i?.id || ''} />
          <label>
            Sección
            <select name="kind" defaultValue={i?.kind}>
              {kinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <div className={css.grid}>
            <Field name="name" label="Nombre" val={i?.name} required />
            <Field name="category" label="Categoría" val={i?.category} />
            <Field name="price" label="Precio ($)" val={i ? i.price / 100 : ''} type="number" required />
            <Field
              name="stock"
              label="Disponibles (vacío para ilimitado)"
              val={i?.stock ?? ''}
              type="number"
            />
          </div>
          <Field name="description" label="Descripción, duración o variantes" val={i?.description} />
          <Field name="photo" type="url" label="Foto HTTPS" val={i?.photo} />
          <label>
            Extras, uno por línea (ej. Aguacate|2.00)
            <textarea
              name="extras"
              defaultValue={i?.extras.map((e) => e.name + '|' + e.price / 100).join('\n')}
            />
          </label>
          <label>
            <input type="checkbox" name="active" defaultChecked={i?.active ?? true} />
            Disponible
          </label>
          <button>Guardar</button>
        </form>
      </details>
    );
  }
  return (
    <div className={css.wrap}>
      <header className={css.row}>
        <a href={'/panel/connect?listing=' + encodeURIComponent(listing)}>← Digital Card</a>
        <b>PICHEA CONNECT</b>
        {site?.published && <a href={'/web/' + a.public_slug}>Ver website ↗</a>}
      </header>
      <section className={css.banner}>
        <small>{live() ? 'Operaciones' : 'Pruebas · sin dinero real'}</small>
        <h1>{loc?.name || 'Tu website'}</h1>
        <div className={css.row}>
          <span>{locations.length} locales</span>
          <span>{pending.length} en proceso</span>
          <strong>
            {money(orders.reduce((t, o) => t + (o.state === 'refunded' ? 0 : o.total), 0))} · últimas{' '}
            {orders.length} órdenes
          </strong>
        </div>
      </section>
      {sp.error && (
        <article role="alert">
          No se pudo confirmar el cambio. Actualiza la página y revisa los datos y el estado en Stripe antes
          de reintentar.
        </article>
      )}
      <nav className={css.row}>
        {locations.map((l) => (
          <a key={l.id} aria-current={l.id === loc.id ? 'page' : undefined} href={base + '&local=' + l.id}>
            {l.name}
          </a>
        ))}
      </nav>
      {owner && !active && (
        <>
          <details open={!site}>
            <summary>Website · {site?.published ? 'Publicado' : 'Borrador'}</summary>
            <form action={editShop}>
              {scope('site', loc)}
              <p>Usamos el nombre, la descripción y la foto de tu ficha. Personaliza tu portada aquí.</p>
              <Field name="headline" label="Título" val={site?.headline} />
              <Field name="cover" type="url" label="Imagen de portada HTTPS" val={site?.cover} />
              <Field
                name="external"
                type="url"
                label="Enlace a tu website externo (HTTPS)"
                val={site?.external_url}
              />
              <label>
                Plantilla
                <select name="layout" defaultValue={site?.layout}>
                  <option value="classic">Panorámica</option>
                  <option value="editorial">Editorial</option>
                </select>
              </label>
              <Field name="color" label="Color de marca" type="color" val={site?.color || '#F52235'} />
              <label>
                <input type="checkbox" name="published" defaultChecked={site?.published} />
                Publicar en /web/{a.public_slug}
              </label>
              <button>Guardar website</button>
            </form>
          </details>
          <details>
            <summary>Stripe Connect · {bank ? 'Cuenta vinculada' : 'Configurar'}</summary>
            <form action={editShop}>
              {scope('bank', loc)}
              <p>
                Todos los locales del mismo titular comparten su cuenta. Stripe verifica el negocio y la
                cuenta bancaria.
              </p>
              {accountReady() ? (
                <button>Continuar verificación en Stripe</button>
              ) : (
                <p>Pagos desactivados. Falta la configuración de la plataforma.</p>
              )}
            </form>
          </details>
          {qr && (
            <details open={!!table}>
              <summary>QR del local o mesa</summary>
              <form method="get" action={panel}>
                <input type="hidden" name="listing" value={listing} />
                <input type="hidden" name="local" value={loc.id} />
                {loc.modes.includes('Mesa') && (
                  <>
                    <Field label="Mesa (opcional)" name="mesa" val={table} />
                    <button>Generar QR</button>
                  </>
                )}
                <img src={qr} width="200" height="200" alt="QR del local" />
                <a href={qr} download={'menu-' + loc.id + '.png'}>
                  Descargar QR
                </a>
              </form>
            </details>
          )}
          {loc && accountReady() && (
            <details>
              <summary>Pagos pendientes</summary>
              <form action={editShop}>
                {scope('sync', loc)}
                <button>Conciliar con Stripe</button>
              </form>
            </details>
          )}
          {site && branch()}
          {loc && branch(loc)}
          {loc && (
            <section>
              <h2>Catálogo de {loc.name}</h2>
              {item()}
              {loc.catalog.map((i) => item(i))}
            </section>
          )}
        </>
      )}
      {!owner && !loc && <p>Pide al dueño acceso a un local.</p>}
      {loc && (
        <section>
          <div className={css.row}>
            <h2>{active ? 'Cocina' : 'Órdenes'}</h2>
            <a href={url + (active ? '' : '&view=cocina')}>
              {active ? 'Volver al panel' : 'Pantalla de cocina ↗'}
            </a>
          </div>
          {active && <Refresh />}
          {queue?.error || backlog?.error ? (
            <p>No se pudieron consultar las órdenes.</p>
          ) : (
            !(active ? pending : orders).length && <p>Sin órdenes para mostrar.</p>
          )}
          <div className={css.grid}>
            {(active ? pending : orders).map((o) => {
              const d = o.details,
                next: Record<string, string> = {
                  received: 'Aceptar',
                  accepted: 'Preparar',
                  preparing: 'Marcar lista',
                  ready: 'Entregar',
                };
              return (
                <article key={o.id}>
                  <small>
                    #{o.id.slice(0, 8)} ·{' '}
                    {new Date(o.created_at).toLocaleString('es-PR', { timeZone: 'America/Puerto_Rico' })}
                  </small>
                  <h3>
                    {stages[o.state as keyof typeof stages]} · {d.mode}
                  </h3>
                  <b>
                    {d.customer} · {d.phone}
                  </b>
                  <p>
                    {d.where} {d.when}
                  </p>
                  {d.lines.map((x) => (
                    <p key={x.id}>
                      <b>
                        {x.qty} × {x.name}
                      </b>{' '}
                      {x.extras.map((e) => e.name).join(', ')}
                    </p>
                  ))}
                  <p>{d.note}</p>
                  <strong>{money(o.total)}</strong>
                  <form action={editShop}>
                    {scope('advance', loc)}
                    <input type="hidden" name="view" value={active ? 'cocina' : ''} />
                    <input type="hidden" name="order" value={o.id} />
                    <input type="hidden" name="state" value={o.state} />
                    {next[o.state] && <button>{next[o.state]}</button>}
                  </form>
                  {owner && o.state !== 'refunded' && (
                    <details>
                      <summary>Reembolso</summary>
                      <form action={editShop}>
                        {scope('refund', loc)}
                        <input type="hidden" name="order" value={o.id} />
                        <input type="hidden" name="state" value={o.state} />
                        <button>Confirmar reembolso de {money(o.total)}</button>
                      </form>
                    </details>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
