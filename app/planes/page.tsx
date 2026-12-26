import Link from 'next/link';
import ConnectPlans from '@/components/ConnectPlans';
import TopBar from '@/components/TopBar';
import { Notice, Sec } from '@/components/Dash';
import { db, getSession, getSettings, money } from '@/lib/auth';
import { hasStripe } from '@/lib/stripe';
import { buyPlan } from '@/app/actions/more';
import { PLAN_PERKS } from '@/lib/plans';
import './plans.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Planes para negocios — Pichea' };

export default async function Planes({ searchParams }: { searchParams: Promise<{ sinpago?: string; error?: string; negocio?: string }> }) {
  const sp = await searchParams;
  const st = await getSettings();
  const se = await getSession();
  const c = db();
  let mine: { id: string; name: string; plan: string }[] = [];
  if (se && c) {
    const { data } = await c.from('listings').select('id,name,plan').eq('owner_id', se.user.id).eq('status', 'approved');
    mine = (data as typeof mine) || [];
  }
  const plans = [
    { key: 'free', name: 'Gratis', price: 0, perks: PLAN_PERKS.free },
    { key: 'pro', name: 'Pro', price: Number(st.plan_pro_price), perks: PLAN_PERKS.pro },
    { key: 'premium', name: 'Premium', price: Number(st.plan_premium_price), perks: PLAN_PERKS.premium },
  ];
  const checkout = hasStripe();
  const selectedBusiness = mine.find(m => m.id === sp.negocio)?.id || mine[0]?.id;
  return (
    <>
      <TopBar title="Planes para negocios" back="/panel" />
      {sp.sinpago && <Notice>Recibimos tu solicitud. Te contactamos para activarlo (ATH Móvil o tarjeta).</Notice>}
      {sp.error && <Notice kind="err">Escoge uno de tus negocios publicados.</Notice>}
      <Sec last>
        <section className="plans-hero" aria-labelledby="planes-title">
          <div className="plans-hero-copy">
            <p className="plans-eyebrow">PICHEA PARA NEGOCIOS</p>
            <h2 id="planes-title">Dale más visibilidad a tu negocio</h2>
            <p>Destaca en Pichea y haz que más personas descubran lo que ofreces.</p>
            <a href="#comparar-planes" className="cta plans-primary">Comparar planes <span aria-hidden="true">↓</span></a>
            <p className="plans-note">Los planes pagados se cobran cada mes. Cancelas cuando quieras desde tu panel.</p>
          </div>
          <figure className="plans-photo">
            <img src="/planes/pichea-planes-storefront.webp" alt="Imagen ilustrativa de una cafetería de fachada terracota y puertas verdes, inspirada en Puerto Rico" width={1440} height={960} fetchPriority="high" />
            <figcaption>Imagen ilustrativa inspirada en los negocios de Puerto Rico.</figcaption>
          </figure>
        </section>

        <section id="comparar-planes" className="plans-compare" aria-labelledby="plans-compare-title">
          <h2 id="plans-compare-title">Escoge tu plan</h2>
          <p>Compara lo que incluye cada opción.</p>
          <div className="plans-grid">
            {plans.map((p) => {
              const priceReady = Number.isFinite(p.price) && p.price > 0;
              const paid = p.key !== 'free';
              return (
                <article key={p.key} className={`panel plans-card plans-card--${p.key}`}>
                  <div>
                    <span className="plans-tier">{p.key === 'pro' ? 'Para destacar' : p.key === 'premium' ? 'Más visibilidad' : 'Para empezar'}</span>
                    <h3>{p.name}</h3>
                    <p className="plans-price">{!paid ? 'Gratis' : priceReady ? money(p.price) : 'No disponible'}{paid && priceReady && <span> / mes</span>}</p>
                  </div>
                  <ul className="plans-perks">
                    {p.perks.map(x => <li key={x}>{x}</li>)}
                  </ul>

                  {!paid ? (
                    <Link href="/publicar" className="cta plans-secondary">Publicar un negocio</Link>
                  ) : !priceReady ? (
                    <p className="plans-status">Este plan no se puede escoger por ahora.</p>
                  ) : !se ? (
                    <Link href="/entrar?next=/planes" className="cta plans-select">Entrar para escoger {p.name}</Link>
                  ) : mine.length === 0 ? (
                    <Link href="/publicar" className="cta plans-select">Publicar o reclamar mi negocio</Link>
                  ) : (
                    <form action={buyPlan} className="plans-checkout">
                      <input type="hidden" name="plan" value={p.key} />
                      <label htmlFor={`plans-business-${p.key}`}>Escoge tu negocio</label>
                      <select id={`plans-business-${p.key}`} name="listing_id" defaultValue={selectedBusiness}>
                        {mine.map(m => <option key={m.id} value={m.id}>{m.name}{m.plan !== 'free' ? ` (${m.plan})` : ''}</option>)}
                      </select>
                      <button className="cta plans-select" type="submit">{checkout ? `Suscribirme a ${p.name} por ${money(p.price)}/mes` : `Solicitar plan ${p.name}`}</button>
                    </form>
                  )}
                </article>
              );
            })}
          </div>
          <p className="plans-disclaimer">Se cobra cada mes con tarjeta por Stripe. Si cancelas, el plan sigue hasta el final del mes pagado.</p>
        </section>
        <ConnectPlans />
      </Sec>
    </>
  );
}
