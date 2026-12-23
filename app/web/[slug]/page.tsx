import { randomUUID } from 'node:crypto';
import { notFound } from 'next/navigation';
import { db } from '@/lib/auth';
import { live, publicSite, accountReady } from '@/lib/commerce-server';
import { secureUrl, stages } from '@/lib/commerce';
import { validCardId } from '@/lib/connect-server';
import Basket from './Basket';
import css from '@/components/commerce.module.css';
export const dynamic = 'force-dynamic';
type Params = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ local?: string; order?: string; error?: string; mesa?: string }>;
};
export async function generateMetadata({ params }: Params) {
  const shop = await publicSite((await params).slug);
  return {
    title: shop?.business.name,
    description: shop?.business.about?.slice(0, 155),
    robots: { index: live(), follow: live() },
  };
}
export default async function Website({ params, searchParams }: Params) {
  const { slug } = await params,
    sp = await searchParams,
    shop = await publicSite(slug);
  if (!shop) notFound();
  const { business: b, site, locations, merchant } = shop,
    loc = locations.find((l) => l.id === sp.local) || locations[0];
  const cover = secureUrl(site.cover || b.photo_url),
    external = secureUrl(site.external_url || b.website);
  const status =
    sp.order && validCardId(sp.order)
      ? (
          await db()!
            .from('cc_orders')
            .select('state')
            .eq('listing', site.listing)
            .eq('id', sp.order)
            .eq('live', live())
            .maybeSingle()
        ).data?.state
      : null;
  return (
    <div className={css.website} style={{ '--accent': site.color } as React.CSSProperties}>
      <div className={css.wrap}>
        <header className={css.row}>
          <strong>{b.name}</strong>
          {b.phone && <a href={'tel:' + b.phone.replace(/[^+0-9]/g, '')}>Llamar</a>}
          {external && <a href={external}>Enlace oficial ↗</a>}
        </header>
        <section className={site.layout === 'editorial' ? css.editorial : css.hero}>
          {cover && <img src={cover} alt="" />}
          <div>
            {secureUrl(shop.logo) && <img src={shop.logo} alt="" width="64" height="64" />}
            <h1>{site.headline || b.name}</h1>
            <p>{b.about}</p>
            <a href="#locales">Ver locales ↓</a>
          </div>
        </section>
        {sp.error && (
          <article role="alert">
            No se pudo abrir el pago. Revisa el inventario, los datos de contacto y la disponibilidad del
            negocio.
          </article>
        )}
        {status && (
          <article role="status">
            <h3>
              Orden {sp.order?.slice(0, 8)} ·{' '}
              {stages[status as keyof typeof stages] ||
                (status === 'expired' ? 'Expirada' : 'Pago pendiente')}
            </h3>
            {status === 'pending' && (
              <p>Si saliste sin pagar, el inventario se libera al expirar la sesión de Stripe.</p>
            )}
            <a href={'/web/' + slug + '?local=' + loc?.id + '&order=' + sp.order}>Actualizar estado</a>
          </article>
        )}
        <section id="locales">
          <nav className={css.row}>
            {locations.map((l) => (
              <a
                key={l.id}
                aria-current={l.id === loc.id ? 'page' : undefined}
                href={'/web/' + slug + '?local=' + l.id + '#locales'}
              >
                {l.name}
              </a>
            ))}
          </nav>
          <p>
            {loc?.address || b.address} · {loc?.hours}
          </p>
        </section>
        {!live() && accountReady() && <b>Modo de prueba · sin cargos reales</b>}
        {loc && (
          <Basket
            cartId={randomUUID()}
            key={loc.id + loc.revision}
            slug={slug}
            table={typeof sp.mesa === 'string' ? sp.mesa.slice(0, 40) : ''}
            loc={loc}
            test={!live()}
            canPay={!!merchant && !!accountReady()}
          />
        )}
        {!!b.services?.length && Array.isArray(b.services) && (
          <section>
            <h2>Servicios del perfil</h2>
            {b.services.map((x: { name: string; description?: string }, i: number) => (
              <article key={i}>
                <b>{x.name}</b>
                <p>{x.description}</p>
              </article>
            ))}
          </section>
        )}
        <footer>
          <a href={'/negocio/' + encodeURIComponent(site.listing) + '#reservar'}>
            Perfil y reservaciones en Pichea ↗
          </a>
        </footer>
      </div>
    </div>
  );
}
